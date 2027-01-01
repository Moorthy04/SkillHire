"""Runs database problems: SQL on MySQL, PostgreSQL, SQL Server, Oracle or SQLite, and pandas.

A database problem defines its tables once, with portable column types (Question.schema). Each test case holds rows
for those tables (TestCase.input) and the table the answer must produce (TestCase.expected_output), both as JSON. So
one problem works on every engine, the way LeetCode's database problems do.

Isolation: SQLite runs in memory in this process, with ATTACH, PRAGMA and extensions refused. Every other SQL engine
is a dedicated sandbox server (runner/ starts them) that SkillHire reaches with an administrator URL. For each
submission SkillHire creates a throwaway user that owns a throwaway schema, runs the candidate's query as that user
with a statement timeout, then drops both. pandas code runs in the pandas sandbox (runner/pandas), which has no
network, or, in local development only, in a child process when pandas is installed here.

Nothing here needs a driver to import: each engine loads its driver only when it is used, and an engine whose URL or
driver is missing is simply not offered.
"""

import datetime
import http.client
import importlib.util
import json
import os
import re
import resource
import secrets
import socket
import subprocess
import tempfile
import time
from contextlib import contextmanager
from dataclasses import asdict
from decimal import Decimal, InvalidOperation
from urllib.parse import unquote, urlsplit

from django.conf import settings

from .runner import RunResult

# ---------- Problem definition ----------

COLUMN_TYPES = {
    "integer": "Whole number",
    "decimal": "Decimal",
    "text": "Text",
    "date": "Date",
    "timestamp": "Date and time",
    "boolean": "True / false",
}

# Words that are reserved in at least one engine, so tables or columns named after them would break somewhere.
RESERVED = {
    "access", "add", "all", "alter", "and", "any", "as", "asc", "audit", "between", "by", "case", "char", "check",
    "cluster", "column", "comment", "compress", "connect", "create", "current", "date", "decimal", "default",
    "delete", "desc", "distinct", "drop", "else", "end", "exclusive", "exists", "file", "float", "for", "from",
    "grant", "group", "having", "identified", "immediate", "in", "increment", "index", "initial", "insert",
    "integer", "intersect", "into", "is", "join", "key", "level", "like", "limit", "lock", "long", "minus", "mode",
    "modify", "not", "null", "number", "of", "offline", "on", "online", "option", "or", "order", "over",
    "partition", "pctfree", "prior", "public", "range", "raw", "rank", "rename", "resource", "revoke", "row",
    "rownum", "rows", "select", "session", "set", "share", "size", "smallint", "start", "successful", "synonym",
    "sysdate", "table", "then", "to", "trigger", "uid", "union", "unique", "update", "user", "validate", "values",
    "varchar", "varchar2", "view", "whenever", "where", "window", "with",
}
IDENTIFIER = re.compile(r"^[a-z][a-z0-9_]{0,29}$")
MAX_ROWS = 1000  # per table in a test case, and per result


def validate_schema(schema):
    """Returns a list of problems with a schema, empty when it's usable on every engine."""
    errors = []
    if not isinstance(schema, list) or not schema:
        return ["Add at least one table."]
    tables = set()
    for table in schema:
        name = str(table.get("name", "")).strip()
        if not IDENTIFIER.match(name):
            errors.append(f"Table “{name}”: use lowercase letters, digits and _, starting with a letter (30 at most).")
        elif name in RESERVED:
            errors.append(f"Table “{name}” is a reserved word in some databases. Rename it.")
        elif name in tables:
            errors.append(f"Two tables are called “{name}”.")
        tables.add(name)
        columns = table.get("columns") or []
        if not columns:
            errors.append(f"Table “{name}” needs at least one column.")
        seen = set()
        for column in columns:
            col = str(column.get("name", "")).strip()
            if not IDENTIFIER.match(col):
                errors.append(f"{name}.{col}: use lowercase letters, digits and _, starting with a letter.")
            elif col in RESERVED:
                errors.append(f"{name}.{col} is a reserved word in some databases. Rename it.")
            elif col in seen:
                errors.append(f"Table “{name}” has two columns called “{col}”.")
            seen.add(col)
            if column.get("type") not in COLUMN_TYPES:
                errors.append(f"{name}.{col}: pick a column type.")
    return errors


def parse_case_input(schema, raw):
    """TestCase.input → {table: [row, ...]}, with every cell converted to its column's type. Raises ValueError."""
    try:
        data = json.loads(raw or "{}")
    except json.JSONDecodeError as exc:
        raise ValueError(f"The test data isn't valid JSON: {exc.msg}.") from exc
    tables = data.get("tables", data) if isinstance(data, dict) else None
    if not isinstance(tables, dict):
        raise ValueError('The test data must look like {"tables": {"table_name": [[...], ...]}}.')
    parsed = {}
    for table in schema:
        rows = tables.get(table["name"], [])
        if not isinstance(rows, list) or len(rows) > MAX_ROWS:
            raise ValueError(f"Table “{table['name']}” needs a list of at most {MAX_ROWS} rows.")
        types = [c["type"] for c in table["columns"]]
        converted = []
        for number, row in enumerate(rows, 1):
            if not isinstance(row, list) or len(row) != len(types):
                raise ValueError(f"{table['name']} row {number}: give exactly {len(types)} values.")
            try:
                converted.append([_to_type(value, kind) for value, kind in zip(row, types)])
            except (ValueError, InvalidOperation) as exc:
                raise ValueError(f"{table['name']} row {number}: {exc}") from exc
        parsed[table["name"]] = converted
    return parsed


def parse_expected(raw):
    """TestCase.expected_output → {"columns": [...], "rows": [[...]]}. Raises ValueError."""
    try:
        data = json.loads(raw or "")
    except json.JSONDecodeError as exc:
        raise ValueError(f"The expected result isn't valid JSON: {exc.msg}.") from exc
    if not isinstance(data, dict) or not isinstance(data.get("columns"), list) or not isinstance(data.get("rows"), list):
        raise ValueError('The expected result must look like {"columns": [...], "rows": [[...], ...]}.')
    return data


def _to_type(value, kind):
    if value is None:
        return None
    if kind == "integer":
        if isinstance(value, bool) or (isinstance(value, float) and not value.is_integer()):
            raise ValueError(f"“{value}” isn't a whole number.")
        return int(str(value).strip())
    if kind == "decimal":
        return Decimal(str(value).strip())
    if kind == "boolean":
        if isinstance(value, bool):
            return value
        text = str(value).strip().lower()
        if text in ("true", "1", "yes"):
            return True
        if text in ("false", "0", "no"):
            return False
        raise ValueError(f"“{value}” isn't true or false.")
    if kind == "date":
        try:
            return datetime.date.fromisoformat(str(value).strip())
        except ValueError:
            raise ValueError(f"“{value}” isn't a date like 2026-01-31.") from None
    if kind == "timestamp":
        try:
            return datetime.datetime.fromisoformat(str(value).strip())
        except ValueError:
            raise ValueError(f"“{value}” isn't a date and time like 2026-01-31 09:30:00.") from None
    return str(value)


# ---------- Comparing results ----------

_NUMBER = re.compile(r"^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$")
_MIDNIGHT = re.compile(r"^(\d{4}-\d{2}-\d{2})[ T]00:00:00$")


def canonical(value):
    """One spelling per value, so engines agree: 100 == 100.00 == Decimal('100'), True == 1, dates as ISO text."""
    if value is None:
        return None
    if isinstance(value, bool):
        return "1" if value else "0"
    if isinstance(value, (int, float, Decimal)):
        return _number(Decimal(str(value)))
    if isinstance(value, datetime.datetime):
        value = value.isoformat(sep=" ")
    elif isinstance(value, (datetime.date, datetime.time)):
        value = value.isoformat()
    elif isinstance(value, (bytes, bytearray, memoryview)):
        value = bytes(value).hex()
    text = str(value).rstrip()
    if _NUMBER.match(text):
        return _number(Decimal(text))
    if text.lower() in ("true", "false"):
        return "1" if text.lower() == "true" else "0"
    midnight = _MIDNIGHT.match(text)
    return midnight.group(1) if midnight else text


def _number(number):
    if not number.is_finite():
        return str(number)
    rounded = number.quantize(Decimal("0.00001")) if number.as_tuple().exponent < -5 else number
    text = format(rounded.normalize(), "f")
    return "0" if text in ("-0", "") else text


def result_table(columns, rows):
    return {"columns": [str(c) for c in columns], "rows": [[canonical(v) for v in row] for row in rows]}


def compare(actual, expected, order_matters):
    """None when the tables match, else a short reason for the candidate."""
    if [c.lower() for c in actual["columns"]] != [str(c).lower() for c in expected["columns"]]:
        return (f"Expected the columns {', '.join(map(str, expected['columns'])) or '(none)'}, "
                f"got {', '.join(actual['columns']) or '(none)'}.")
    want = [[canonical(v) for v in row] for row in expected["rows"]]
    got = actual["rows"]
    if len(got) != len(want):
        return f"Expected {len(want)} row{'' if len(want) == 1 else 's'}, got {len(got)}."
    if not order_matters:
        key = lambda row: [(v is None, v or "") for v in row]  # noqa: E731
        got, want = sorted(got, key=key), sorted(want, key=key)
    if got != want:
        return "The rows differ from the expected result." + ("" if order_matters else " (Row order is ignored.)")
    return None


# ---------- Engines ----------

class SqlError(Exception):
    pass


class SqlTimeout(Exception):
    pass


NO_RESULT = "Your query didn't return a table. Write a SELECT (or WITH ... SELECT) statement."


def _strip(query):
    return re.sub(r"[\s;]+$", "", (query or "").strip())


def _run_name():
    return "sh_" + secrets.token_hex(6)


def _password():
    return "Sh" + secrets.token_hex(12) + "x9"  # starts with a letter, mixes case and digits: every engine accepts it


def _driver(module):
    return importlib.util.find_spec(module) is not None


class Engine:
    key = label = monaco = ""
    setting = driver = None

    def url(self):
        return getattr(settings, self.setting, "") if self.setting else ""

    def available(self):
        return bool(self.url()) and _driver(self.driver)

    def session(self, time_limit):  # pragma: no cover - each engine overrides it
        raise NotImplementedError


def _ddl(table, types):
    columns = ", ".join(f"{c['name']} {types[c['type']]}" for c in table["columns"])
    return f"CREATE TABLE {table['name']} ({columns})"


def _fetch(cursor):
    if cursor.description is None:
        raise SqlError(NO_RESULT)
    columns = [d[0] for d in cursor.description]
    rows = cursor.fetchmany(MAX_ROWS + 1)
    if len(rows) > MAX_ROWS:
        raise SqlError(f"Your query returned more than {MAX_ROWS} rows.")
    return columns, [list(r) for r in rows]


# SQLite: in memory, in this process.

class SQLite(Engine):
    key, label, monaco = "sqlite", "SQLite", "sql"
    TYPES = {"integer": "INTEGER", "decimal": "REAL", "text": "TEXT", "date": "TEXT", "timestamp": "TEXT",
             "boolean": "INTEGER"}

    def available(self):
        return True

    @contextmanager
    def session(self, time_limit):
        yield self

    def run(self, schema, tables, query, time_limit):
        import sqlite3

        def value(v):
            if isinstance(v, bool):
                return int(v)
            if isinstance(v, Decimal):
                return float(v)
            if isinstance(v, datetime.datetime):
                return v.isoformat(sep=" ")
            if isinstance(v, datetime.date):
                return v.isoformat()
            return v

        conn = sqlite3.connect(":memory:")
        try:
            for table in schema:
                conn.execute(_ddl(table, self.TYPES))
                marks = ", ".join("?" for _ in table["columns"])
                conn.executemany(f"INSERT INTO {table['name']} VALUES ({marks})",
                                 [[value(v) for v in row] for row in tables[table["name"]]])
            conn.commit()
            denied = {sqlite3.SQLITE_ATTACH, sqlite3.SQLITE_DETACH, sqlite3.SQLITE_PRAGMA}
            conn.set_authorizer(lambda action, *_: sqlite3.SQLITE_DENY if action in denied else sqlite3.SQLITE_OK)
            deadline = time.monotonic() + time_limit
            conn.set_progress_handler(lambda: 1 if time.monotonic() > deadline else 0, 20000)
            try:
                return _fetch(conn.execute(query))
            except sqlite3.OperationalError as exc:
                if "interrupted" in str(exc):
                    raise SqlTimeout() from exc
                raise SqlError(str(exc)) from exc
            except (sqlite3.Error, sqlite3.Warning) as exc:
                raise SqlError(str(exc)) from exc
        finally:
            conn.close()


# PostgreSQL: a throwaway login role owning a schema of the same name, which is first on its search_path.

class PostgreSQL(Engine):
    key, label, monaco, setting, driver = "postgresql", "PostgreSQL", "pgsql", "SQL_POSTGRES_URL", "psycopg"
    TYPES = {"integer": "BIGINT", "decimal": "NUMERIC", "text": "TEXT", "date": "DATE", "timestamp": "TIMESTAMP",
             "boolean": "BOOLEAN"}

    @contextmanager
    def session(self, time_limit):
        import psycopg
        from psycopg.conninfo import make_conninfo

        name, password = _run_name(), _password()
        admin = psycopg.connect(self.url(), autocommit=True, connect_timeout=10)
        try:
            admin.execute(f"CREATE ROLE {name} LOGIN PASSWORD '{password}' CONNECTION LIMIT 2")
            admin.execute(f"CREATE SCHEMA {name} AUTHORIZATION {name}")
            self.conn = psycopg.connect(make_conninfo(self.url(), user=name, password=password), connect_timeout=10)
            try:
                yield self
            finally:
                self.conn.close()
        finally:
            admin.execute("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE usename = %s", (name,))
            admin.execute(f"DROP SCHEMA IF EXISTS {name} CASCADE")
            admin.execute(f"DROP ROLE IF EXISTS {name}")
            admin.close()

    def run(self, schema, tables, query, time_limit):
        import psycopg

        conn = self.conn
        if conn.info.transaction_status != psycopg.pq.TransactionStatus.IDLE:
            conn.rollback()
        try:
            # Everything happens in one transaction that is always rolled back, so each case starts clean.
            with conn.transaction(force_rollback=True), conn.cursor() as cur:
                for table in schema:
                    cur.execute(f"DROP TABLE IF EXISTS {table['name']} CASCADE")
                    cur.execute(_ddl(table, self.TYPES))
                    marks = ", ".join("%s" for _ in table["columns"])
                    if tables[table["name"]]:
                        cur.executemany(f"INSERT INTO {table['name']} VALUES ({marks})", tables[table["name"]])
                cur.execute(f"SET LOCAL statement_timeout = {int(time_limit * 1000)}")
                # A prepared statement is a single statement: "COMMIT; DROP ..." is refused by the server.
                cur.execute(query, prepare=True)
                return _fetch(cur)
        except psycopg.errors.QueryCanceled as exc:
            raise SqlTimeout() from exc
        except psycopg.Error as exc:
            message = getattr(getattr(exc, "diag", None), "message_primary", None) or str(exc)
            raise SqlError(message) from exc


# MySQL: a throwaway user with rights on one throwaway database only.

class MySQL(Engine):
    key, label, monaco, setting, driver = "mysql", "MySQL", "mysql", "SQL_MYSQL_URL", "pymysql"
    TYPES = {"integer": "BIGINT", "decimal": "DECIMAL(24,6)", "text": "VARCHAR(1000)", "date": "DATE",
             "timestamp": "DATETIME", "boolean": "BOOLEAN"}

    def _params(self):
        parts = urlsplit(self.url())
        return {"host": parts.hostname, "port": parts.port or 3306, "user": unquote(parts.username or ""),
                "password": unquote(parts.password or ""), "connect_timeout": 10, "charset": "utf8mb4"}

    @contextmanager
    def session(self, time_limit):
        import pymysql

        name, password = _run_name(), _password()
        admin = pymysql.connect(**self._params(), autocommit=True)
        try:
            with admin.cursor() as cur:
                cur.execute(f"CREATE DATABASE `{name}`")
                cur.execute(f"CREATE USER '{name}'@'%%' IDENTIFIED BY %s WITH MAX_USER_CONNECTIONS 2", (password,))
                cur.execute(f"GRANT ALL ON `{name}`.* TO '{name}'@'%%'")
            self.connect = lambda: pymysql.connect(
                **{**self._params(), "user": name, "password": password}, database=name, autocommit=True,
                read_timeout=time_limit + 5, write_timeout=30)
            self.conn = self.connect()
            try:
                yield self
            finally:
                self.conn.close()
        finally:
            with admin.cursor() as cur:
                cur.execute("SELECT id FROM information_schema.processlist WHERE user = %s", (name,))
                for (thread,) in cur.fetchall():
                    try:
                        cur.execute(f"KILL {int(thread)}")
                    except pymysql.MySQLError:
                        pass
                cur.execute(f"DROP DATABASE IF EXISTS `{name}`")
                cur.execute(f"DROP USER IF EXISTS '{name}'@'%%'")
            admin.close()

    def run(self, schema, tables, query, time_limit):
        import pymysql

        try:
            self.conn.ping(reconnect=False)
        except pymysql.MySQLError:
            self.conn = self.connect()
        try:
            with self.conn.cursor() as cur:
                for table in reversed(schema):
                    cur.execute(f"DROP TABLE IF EXISTS {table['name']}")
                for table in schema:
                    cur.execute(_ddl(table, self.TYPES))
                    marks = ", ".join("%s" for _ in table["columns"])
                    if tables[table["name"]]:
                        cur.executemany(f"INSERT INTO {table['name']} VALUES ({marks})", tables[table["name"]])
                cur.execute(f"SET SESSION MAX_EXECUTION_TIME = {int(time_limit * 1000)}")
                # PyMySQL sends one statement per call unless multi-statements is switched on, which it isn't.
                cur.execute(query.replace("%", "%%"))
                return _fetch(cur)
        except pymysql.MySQLError as exc:
            code = exc.args[0] if exc.args else 0
            if code in (3024, 2013, 1317):  # max execution time exceeded, lost connection (read timeout), interrupted
                raise SqlTimeout() from exc
            raise SqlError(str(exc.args[1]) if len(exc.args) > 1 else str(exc)) from exc


# SQL Server: a throwaway login that owns a throwaway database.

class SQLServer(Engine):
    key, label, monaco, setting, driver = "mssql", "MS SQL Server", "sql", "SQL_MSSQL_URL", "pymssql"
    TYPES = {"integer": "BIGINT", "decimal": "DECIMAL(24,6)", "text": "NVARCHAR(1000)", "date": "DATE",
             "timestamp": "DATETIME2", "boolean": "BIT"}

    def _params(self):
        parts = urlsplit(self.url())
        return {"server": parts.hostname, "port": parts.port or 1433, "user": unquote(parts.username or ""),
                "password": unquote(parts.password or ""), "login_timeout": 10}

    @contextmanager
    def session(self, time_limit):
        import pymssql

        name, password = _run_name(), _password()
        admin = pymssql.connect(**self._params(), autocommit=True)
        try:
            cur = admin.cursor()
            cur.execute(f"CREATE DATABASE [{name}]")
            cur.execute(f"CREATE LOGIN [{name}] WITH PASSWORD = '{password}', CHECK_POLICY = OFF, "
                        f"DEFAULT_DATABASE = [{name}]")
            cur.execute(f"USE [{name}]; CREATE USER [{name}] FOR LOGIN [{name}]; "
                        f"ALTER ROLE db_owner ADD MEMBER [{name}]; USE master;")
            self.connect = lambda: pymssql.connect(
                **{**self._params(), "user": name, "password": password}, database=name, autocommit=True,
                timeout=int(time_limit) + 1)
            self.conn = self.connect()
            try:
                yield self
            finally:
                self.conn.close()
        finally:
            cur = admin.cursor()
            cur.execute(f"IF DB_ID('{name}') IS NOT NULL BEGIN "
                        f"ALTER DATABASE [{name}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [{name}]; END")
            cur.execute(f"IF SUSER_ID('{name}') IS NOT NULL DROP LOGIN [{name}]")
            admin.close()

    def run(self, schema, tables, query, time_limit):
        import pymssql

        try:
            cur = self.conn.cursor()
            cur.execute("SELECT 1")
            cur.fetchall()
        except pymssql.Error:
            self.conn = self.connect()
        cur = self.conn.cursor()
        try:
            for table in reversed(schema):
                cur.execute(f"DROP TABLE IF EXISTS {table['name']}")
            for table in schema:
                cur.execute(_ddl(table, self.TYPES))
                marks = ", ".join("%s" for _ in table["columns"])
                if tables[table["name"]]:
                    cur.executemany(f"INSERT INTO {table['name']} VALUES ({marks})", tables[table["name"]])
            cur.execute(query.replace("%", "%%"))
            while cur.description is None and cur.nextset():
                pass
            return _fetch(cur)
        except pymssql.Error as exc:
            text = str(exc)
            if "timed out" in text.lower() or "20003" in text:
                raise SqlTimeout() from exc
            raise SqlError(text) from exc


# Oracle: a throwaway user, whose own schema holds the tables.

class Oracle(Engine):
    key, label, monaco, setting, driver = "oracle", "Oracle", "sql", "SQL_ORACLE_URL", "oracledb"
    TYPES = {"integer": "NUMBER(19)", "decimal": "NUMBER", "text": "VARCHAR2(1000)", "date": "DATE",
             "timestamp": "TIMESTAMP", "boolean": "NUMBER(1)"}

    def _params(self):
        parts = urlsplit(self.url())
        return {"user": unquote(parts.username or ""), "password": unquote(parts.password or ""),
                "dsn": f"{parts.hostname}:{parts.port or 1521}/{parts.path.lstrip('/')}"}

    @contextmanager
    def session(self, time_limit):
        import oracledb

        name, password = _run_name().upper(), _password()
        admin = oracledb.connect(**self._params())
        try:
            cur = admin.cursor()
            cur.execute(f'CREATE USER {name} IDENTIFIED BY "{password}" DEFAULT TABLESPACE USERS QUOTA 50M ON USERS')
            cur.execute(f"GRANT CREATE SESSION, CREATE TABLE TO {name}")

            def connect():
                conn = oracledb.connect(**{**self._params(), "user": name, "password": password})
                conn.call_timeout = int(time_limit * 1000)

                def as_decimal(cursor, metadata):  # exact numbers, not floats
                    if metadata.type_code is oracledb.DB_TYPE_NUMBER:
                        return cursor.var(Decimal, arraysize=cursor.arraysize)
                    return None

                conn.outputtypehandler = as_decimal
                return conn

            self.connect = connect
            self.conn = connect()
            try:
                yield self
            finally:
                self.conn.close()
        finally:
            cur = admin.cursor()
            cur.execute("SELECT sid, serial# FROM v$session WHERE username = :1", [name])
            for sid, serial in cur.fetchall():
                try:
                    cur.execute(f"ALTER SYSTEM KILL SESSION '{int(sid)},{int(serial)}' IMMEDIATE")
                except oracledb.Error:
                    pass
            cur.execute(f"DROP USER {name} CASCADE")
            admin.close()

    def run(self, schema, tables, query, time_limit):
        import oracledb

        try:
            self.conn.ping()
        except oracledb.Error:
            self.conn = self.connect()
        cur = self.conn.cursor()
        try:
            cur.execute("SELECT table_name FROM user_tables")
            for (existing,) in cur.fetchall():
                cur.execute(f'DROP TABLE "{existing}" CASCADE CONSTRAINTS PURGE')
            for table in schema:
                cur.execute(_ddl(table, self.TYPES))
                marks = ", ".join(f":{i + 1}" for i in range(len(table["columns"])))
                rows = [[int(v) if isinstance(v, bool) else v for v in row] for row in tables[table["name"]]]
                if rows:
                    cur.executemany(f"INSERT INTO {table['name']} VALUES ({marks})", rows)
            self.conn.commit()
            cur.execute(query)
            return _fetch(cur)
        except oracledb.Error as exc:
            text = str(exc)
            if "DPY-4024" in text or "ORA-03156" in text or "DPI-1067" in text:
                raise SqlTimeout() from exc
            raise SqlError(text.split("\n")[0]) from exc


# pandas: the candidate writes solve(table_a, table_b, ...) -> DataFrame.

PANDAS_HARNESS = r'''
import json as _json, sys as _sys
import pandas as pd

_data = _json.loads(_sys.stdin.read())
_DTYPES = {"integer": "Int64", "decimal": "float64", "text": "string", "boolean": "boolean"}


def _frame(table):
    frame = pd.DataFrame(_data["tables"][table["name"]], columns=[c["name"] for c in table["columns"]])
    for column in table["columns"]:
        name, kind = column["name"], column["type"]
        if kind in ("date", "timestamp"):
            frame[name] = pd.to_datetime(frame[name])
        else:
            frame[name] = frame[name].astype(_DTYPES[kind])
    return frame


__SOLUTION__

_result = solve(**{t["name"]: _frame(t) for t in _data["schema"]})
if isinstance(_result, pd.Series):
    _result = _result.to_frame()
if not isinstance(_result, pd.DataFrame):
    raise TypeError(f"solve() must return a pandas DataFrame, not {type(_result).__name__}")
_rows = _result.astype(object).where(pd.notna(_result), None).values.tolist()
print("\n__SKILLHIRE_RESULT__" + _json.dumps({"columns": [str(c) for c in _result.columns], "rows": _rows}, default=str))
'''
RESULT_MARK = "__SKILLHIRE_RESULT__"


def _json_value(value):
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, (datetime.date, datetime.datetime)):
        return value.isoformat(sep=" ") if isinstance(value, datetime.datetime) else value.isoformat()
    return value


def _pandas_local_ok():
    if settings.CODE_RUNNER not in ("local", "auto") or settings.JUDGE0_URL or settings.PISTON_URL:
        return False  # never run candidate Python outside a sandbox on a server that has one
    try:
        return subprocess.run(["python3", "-I", "-c", "import pandas"], capture_output=True, timeout=20).returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


class Pandas(Engine):
    key, label, monaco = "pandas", "Pandas", "python"
    _local = None

    def available(self):
        if settings.PANDAS_RUNNER_URL:
            return True
        if Pandas._local is None:
            Pandas._local = _pandas_local_ok()
        return Pandas._local

    @contextmanager
    def session(self, time_limit):
        yield self

    def run(self, schema, tables, query, time_limit):
        script = PANDAS_HARNESS.replace("__SOLUTION__", query)
        stdin = json.dumps({"schema": schema, "tables": {
            name: [[_json_value(v) for v in row] for row in rows] for name, rows in tables.items()}})
        result = _pandas_remote(script, stdin, time_limit) if settings.PANDAS_RUNNER_URL else \
            _pandas_local(script, stdin, time_limit)
        if result.status == "time_limit":
            raise SqlTimeout()
        if result.status != "accepted" or RESULT_MARK not in result.stdout:
            raise SqlError(_pandas_error(result.stderr) or "Your code didn't return a DataFrame.")
        payload = json.loads(result.stdout.rsplit(RESULT_MARK, 1)[1].strip())
        return payload["columns"], payload["rows"]


def _pandas_error(stderr):
    """The last line of a traceback is what the candidate needs; the harness frames before it are noise."""
    lines = [line for line in (stderr or "").strip().splitlines() if line.strip()]
    return lines[-1][:500] if lines else ""


def _pandas_local(script, stdin, time_limit):
    def limits():
        resource.setrlimit(resource.RLIMIT_CPU, (time_limit, time_limit + 1))
        os.setsid()

    env = {"PATH": os.environ.get("PATH", "/usr/bin:/bin"), "HOME": "/tmp", "LANG": "C.UTF-8",
           "OPENBLAS_NUM_THREADS": "1", "OMP_NUM_THREADS": "1"}
    with tempfile.TemporaryDirectory(prefix="skillhire-pandas-") as workdir:
        path = os.path.join(workdir, "main.py")
        with open(path, "w") as source:
            source.write(script)
        started = time.monotonic()
        try:
            proc = subprocess.run(["python3", "-I", path], cwd=workdir, input=stdin, capture_output=True, text=True,
                                  timeout=time_limit + 5, env=env, preexec_fn=limits)
        except subprocess.TimeoutExpired:
            return RunResult("time_limit")
    elapsed = int((time.monotonic() - started) * 1000)
    if proc.returncode < 0:
        return RunResult("time_limit", proc.stdout, proc.stderr, elapsed)
    return RunResult("accepted" if proc.returncode == 0 else "runtime_error", proc.stdout, proc.stderr, elapsed)


class _UnixConnection(http.client.HTTPConnection):
    def __init__(self, path, timeout):
        super().__init__("localhost", timeout=timeout)
        self.socket_path = path

    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.sock.settimeout(self.timeout)
        self.sock.connect(self.socket_path)


def _pandas_remote(script, stdin, time_limit):
    """POST /run to the pandas sandbox: unix:///path/to/pandas.sock, or http://host:port."""
    url = settings.PANDAS_RUNNER_URL
    timeout = time_limit + 30
    body = json.dumps({"code": script, "stdin": stdin, "time_limit": time_limit})
    try:
        if url.startswith("unix://"):
            conn = _UnixConnection(url[len("unix://"):], timeout)
        else:
            parts = urlsplit(url)
            conn = http.client.HTTPConnection(parts.hostname, parts.port or 80, timeout=timeout)
        conn.request("POST", "/run", body, {"Content-Type": "application/json"})
        response = conn.getresponse()
        data = json.loads(response.read() or b"{}")
        conn.close()
    except (OSError, http.client.HTTPException, ValueError) as exc:
        return RunResult("error", stderr=f"The pandas runner is unavailable: {exc}")
    return RunResult(data.get("status", "error"), data.get("stdout", ""), data.get("stderr", ""),
                     int(data.get("time_ms", 0)))


ENGINES = {engine.key: engine for engine in (MySQL(), PostgreSQL(), SQLServer(), Oracle(), SQLite(), Pandas())}


def engine_labels():
    """Every engine SkillHire supports, in the order candidates see them."""
    return {key: engine.label for key, engine in ENGINES.items()}


def engine_status():
    return {key: engine.available() for key, engine in ENGINES.items()}


# ---------- Running a submission ----------

def run_data_against(engine_key, query, question, cases):
    """Like runner.run_against, for a database problem: per-case results, stdout holding the result table as JSON."""
    engine = ENGINES.get(engine_key)
    time_limit = question.time_limit_seconds
    if engine is None:
        return [_failed(c, "error", f"Unsupported engine: {engine_key}") for c in cases]
    if not engine.available():
        return [_failed(c, "error", f"{engine.label} isn't available on this server right now. "
                                    "Please pick another option.") for c in cases]
    query = query if engine_key == "pandas" else _strip(query)
    if not query.strip():
        return [_failed(c, "runtime_error", "Write your answer first.") for c in cases]

    results = []
    try:
        with engine.session(time_limit) as session:
            for case in cases:
                results.append(_run_case(session, engine_key, query, question, case, time_limit))
    except Exception as exc:  # the sandbox itself failed: no case can be judged
        message = f"The {engine.label} sandbox failed: {str(exc).splitlines()[0][:300] if str(exc) else type(exc).__name__}"
        done = {r["case_id"] for r in results}
        results += [_failed(c, "error", message) for c in cases if c.id not in done]
    return results


def _run_case(session, engine_key, query, question, case, time_limit):
    try:
        tables = parse_case_input(question.schema, case.input)
    except ValueError as exc:
        return _failed(case, "error", f"This test case's data is broken: {exc}")
    started = time.monotonic()
    try:
        columns, rows = session.run(question.schema, tables, query, time_limit)
    except SqlTimeout:
        return _failed(case, "time_limit", "", elapsed=int((time.monotonic() - started) * 1000))
    except SqlError as exc:
        return _failed(case, "runtime_error", str(exc), elapsed=int((time.monotonic() - started) * 1000))
    elapsed = int((time.monotonic() - started) * 1000)
    actual = result_table(columns, rows)
    stdout = json.dumps(actual)
    try:
        expected = parse_expected(case.expected_output)
    except ValueError:
        expected = None
    if expected and not any(str(c).strip() for c in expected["columns"]):
        expected = None  # columns still blank in HR's editor
    reason = compare(actual, expected, question.order_matters) if expected else "There's no expected result yet."
    status = "accepted" if reason is None else "wrong_answer"
    result = RunResult(status, stdout, reason or "", elapsed)
    return {"case_id": case.id, "is_sample": case.is_sample, "weight": case.weight, "passed": reason is None,
            **asdict(result)}


def _failed(case, status, message, elapsed=0):
    return {"case_id": case.id, "is_sample": case.is_sample, "weight": case.weight, "passed": False,
            **asdict(RunResult(status, "", message, elapsed))}

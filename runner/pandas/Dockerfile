# SkillHire's pandas sandbox. Built and started by `docker compose --profile pandas up -d` in runner/.
FROM python:3.12-slim

RUN pip install --no-cache-dir "pandas==2.2.*" "numpy==2.*" \
 && useradd --uid 10001 --no-create-home --shell /usr/sbin/nologin sandbox

COPY server.py /srv/server.py
USER sandbox
ENV PYTHONDONTWRITEBYTECODE=1
CMD ["python3", "-I", "/srv/server.py"]

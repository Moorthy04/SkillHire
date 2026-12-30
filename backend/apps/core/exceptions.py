from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import exceptions, status
from rest_framework.response import Response
from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    """Return every error as {"detail": str, "errors": {field: [msg]}} so the UI has one shape."""
    if isinstance(exc, DjangoValidationError):
        exc = exceptions.ValidationError(exc.message_dict if hasattr(exc, "message_dict") else exc.messages)
    response = exception_handler(exc, context)
    if response is None:
        return None
    data = response.data
    if isinstance(data, dict) and "detail" in data and len(data) == 1:
        return Response({"detail": str(data["detail"]), "errors": {}}, status=response.status_code)
    errors = data if isinstance(data, dict) else {"non_field_errors": data}
    return Response({"detail": _first_message(errors), "errors": errors}, status=response.status_code or status.HTTP_400_BAD_REQUEST)


def _first_message(errors):
    for value in errors.values():
        if isinstance(value, list) and value:
            return str(value[0]) if not isinstance(value[0], dict) else "Please check the highlighted fields."
        if isinstance(value, str):
            return value
        if isinstance(value, dict):
            return _first_message(value)
    return "Something went wrong."

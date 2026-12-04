from collections.abc import Iterator

from app.main import create_app

type Json = dict[str, object]

UNBOUNDED_ALLOWED = {
    "Body_upload_book_api_v1_books_post.file",
    "ClientEvent.payload (free-form object)",
}
EXEMPT_FORMATS = {"uuid", "binary", "date-time", "date"}


def as_json(value: object) -> Json:
    assert isinstance(value, dict)
    return {str(key): item for key, item in value.items()}


def as_list(value: object) -> list[Json]:
    assert isinstance(value, list)
    return [as_json(item) for item in value]


def is_free_text(schema: Json) -> bool:
    return (
        schema.get("type") == "string"
        and not {"maxLength", "enum", "const", "pattern"} & schema.keys()
        and schema.get("format") not in EXEMPT_FORMATS
    )


def unbounded(path: str, schema: Json, components: Json) -> Iterator[str]:
    reference = schema.get("$ref")
    if isinstance(reference, str):
        name = reference.split("/")[-1]
        properties = as_json(as_json(components[name]).get("properties", {}))
        for prop, sub in properties.items():
            yield from unbounded(f"{name}.{prop}", as_json(sub), components)
        return
    for option in as_list(schema.get("anyOf", [])) + as_list(schema.get("oneOf", [])):
        yield from unbounded(path, option, components)
    if schema.get("type") == "array":
        if "maxItems" not in schema:
            yield f"{path} (array without maxItems)"
        yield from unbounded(f"{path}[]", as_json(schema.get("items", {})), components)
    if isinstance(schema.get("additionalProperties"), dict):
        yield f"{path} (free-form object)"
    if is_free_text(schema):
        yield path


def request_schemas(openapi: Json) -> Iterator[tuple[str, Json]]:
    for path, operations in as_json(openapi["paths"]).items():
        for method, operation in as_json(operations).items():
            details = as_json(operation)
            for parameter in as_list(details.get("parameters", [])):
                yield f"{method.upper()} {path}?{parameter['name']}", as_json(parameter["schema"])
            body = as_json(details.get("requestBody", {}))
            for media in as_json(body.get("content", {})).values():
                yield f"{method.upper()} {path} body", as_json(as_json(media)["schema"])


def test_every_free_text_input_has_a_maximum_length() -> None:
    openapi: Json = create_app().openapi()
    components = as_json(as_json(openapi["components"])["schemas"])

    problems = [
        found
        for label, schema in request_schemas(openapi)
        for found in unbounded(label, schema, components)
        if found not in UNBOUNDED_ALLOWED
    ]

    assert problems == []

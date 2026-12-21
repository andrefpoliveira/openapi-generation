import pytest

from openapi.models.errors.plainextraserror import PlainExtrasErrorData
from openapi.models.errors.sensitiveextraserror import SensitiveExtrasErrorData
from openapi.models.errors.sensitivemarkederror import SensitiveMarkedErrorData
from openapi.models.errors.sensitivenestedextraserror import SensitiveNestedExtrasErrorData
from openapi.models.shared.sensitivemarkedmodel import SensitiveMarkedModel
from openapi.models.shared.sensitiveoptionalmodel import SensitiveOptionalModel


@pytest.mark.parametrize("render", [repr, str])
def test_marked_model_masks_unknown_fields(render):
    raw = {"value": "private-value", "unknownKey": "private-unknown"}
    model = SensitiveMarkedModel.model_validate(raw)
    text = render(model)
    assert "private-" not in text
    assert "value='[REDACTED]'" in text
    assert "unknownKey='[REDACTED]'" in text
    assert model.model_dump(by_alias=True) == raw
    assert "[REDACTED]" not in render(SensitiveMarkedModel())


@pytest.mark.parametrize("render", [repr, str])
def test_unknown_fields_of_unmarked_model_stay_visible(render):
    raw = {
        "label": "public-label",
        "code": "private-code",
        "count": 0,
        "enabled": False,
        "nullableCode": None,
        "extraLabel": "public-extra",
    }
    model = SensitiveOptionalModel.model_validate(raw)
    text = render(model)
    assert "private-" not in text
    for field in ("code", "count", "enabled"):
        assert f"{field}='[REDACTED]'" in text
    assert "nullable_code=None" in text
    assert "label='public-label'" in text
    assert "extraLabel='public-extra'" in text
    assert model.model_dump(by_alias=True) == raw


@pytest.mark.parametrize("render", [repr, str])
@pytest.mark.parametrize(
    "error_data, extra",
    [
        (SensitiveExtrasErrorData, "private-extra"),
        (SensitiveNestedExtrasErrorData, {"label": "public-label", "code": "private-extra"}),
    ],
)
def test_decoded_error_extras_are_masked(render, error_data, extra):
    raw = {"message": "public-message", "detail": extra}
    data = error_data.model_validate(raw)
    text = render(data)
    assert "private-" not in text
    assert "public-label" not in text
    assert "message='public-message'" in text
    assert "detail='[REDACTED]'" in text
    assert data.model_dump(by_alias=True) == raw


@pytest.mark.parametrize("render", [repr, str])
def test_marked_error_masks_declared_and_unknown_fields(render):
    raw = {"message": "private-message", "detail": "private-extra"}
    data = SensitiveMarkedErrorData.model_validate(raw)
    text = render(data)
    assert "private-" not in text
    assert "message='[REDACTED]'" in text
    assert "detail='[REDACTED]'" in text
    assert data.model_dump(by_alias=True) == raw


@pytest.mark.parametrize("render", [repr, str])
def test_error_extras_without_sensitive_values_stay_visible(render):
    raw = {"message": "public-message", "detail": "public-extra"}
    data = PlainExtrasErrorData.model_validate(raw)
    text = render(data)
    assert "[REDACTED]" not in text
    assert "message='public-message'" in text
    assert "detail='public-extra'" in text
    assert data.model_dump(by_alias=True) == raw

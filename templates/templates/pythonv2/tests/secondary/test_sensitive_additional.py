import pytest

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

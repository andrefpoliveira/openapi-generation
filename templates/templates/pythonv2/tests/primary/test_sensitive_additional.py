import json

import pytest

from openapi.models.errors.sensitivebodyerror import SensitiveBodyErrorData
from openapi.models.errors.sensitivedetailserror import SensitiveDetailsErrorData
from openapi.models.operations.sensitivemodelfields import SensitiveModelFieldsRequest
from openapi.models.shared.classvar import ClassVar
from openapi.models.shared.frozenset import FrozenSet
from openapi.models.shared.objwithstringadditionalproperties import ObjWithStringAdditionalProperties
from openapi.models.shared.sensitivebodypayload import SensitiveBodyPayload
from openapi.models.shared.sensitivemodel import SensitiveModel


@pytest.mark.parametrize("render", [repr, str])
def test_sensitive_model_fields(render):
    raw = {
        "from": "private-source",
        "backupCode": "private-backup",
        "category": "silver",
        "nullableCode": "private-required",
        "optionalCode": "private-optional",
        "privateNotes": {"note": "private-note"},
        "privateChoice": "private-choice",
    }
    model = SensitiveModel.model_validate(raw)
    text = render(model)
    assert "private-" not in text
    assert "silver" not in text
    assert "from_='[REDACTED]'" in text
    assert text.count("[REDACTED]") == len(raw)
    assert model.from_ == raw["from"]
    assert model.model_dump(by_alias=True) == raw
    encoded = model.model_dump_json(by_alias=True)
    assert json.loads(encoded) == raw
    assert SensitiveModel.model_validate_json(encoded) == model
    assert model != model.model_copy(update={"from_": "different"})

    missing = SensitiveModel(nullable_code=None)
    assert "optional_code=Unset()" in render(missing)
    assert "[REDACTED]" not in render(missing)
    assert "nullable_code=None" in render(missing)
    assert "optional_code=None" in render(SensitiveModel(nullable_code=None, optional_code=None))

    for choice in (0, ""):
        falsy = SensitiveModel.model_validate({"nullableCode": "", "privateChoice": choice})
        assert "nullable_code='[REDACTED]'" in render(falsy)
        assert "private_choice='[REDACTED]'" in render(falsy)
        assert falsy.model_dump(by_alias=True) == {"nullableCode": "", "privateChoice": choice}


@pytest.mark.parametrize("render", [repr, str])
@pytest.mark.parametrize("choice", [["private-list"], {"label": "private-label"}])
def test_nested_sensitive_values(render, choice):
    model = SensitiveBodyPayload.model_validate({
        "name": "public-name",
        "token": "private-token",
        "password": "private-password",
        "tokens": ["private-item"],
        "tokensOrLabel": choice,
        "nested": {"label": "public-label", "secret": "private-nested"},
        "labels": {"visible": "public-visible", "extra": "private-extra"},
        "whole": {"value": "private-whole"},
        "unrelated": {"secret": "public-unrelated"},
        "tree": {"children": [{"label": "public-leaf", "secret": "private-leaf"}]},
    })
    text = render(model)
    assert "private-" not in text
    for value in ("public-name", "public-label", "public-visible", "public-unrelated", "public-leaf"):
        assert value in text
    for key in ("password", "token", "tokens", "tokens_or_label", "whole", "extra"):
        assert f"{key}='[REDACTED]'" in text
    assert "value='[REDACTED]'" in render(model.whole)
    assert "private-" not in render(model.whole)
    assert model.model_dump(by_alias=True)["tokensOrLabel"] == choice


@pytest.mark.parametrize("render", [repr, str])
def test_sensitive_request_and_error_data(render):
    request = SensitiveModelFieldsRequest(ticket_code="private-query", page=2)
    assert "ticket_code='[REDACTED]'" in render(request)
    assert "page=2" in render(request)
    assert "private-query" not in render(request)
    data = SensitiveBodyErrorData(message="public-description", secret="private-detail")
    assert "secret='[REDACTED]'" in render(data)
    assert "public-description" in render(data)
    assert "private-detail" not in render(data)


@pytest.mark.parametrize("render", [repr, str])
def test_sensitive_additional_properties(render):
    model = SensitiveModel.model_validate({
        "nullableCode": None,
        "details": {"publicLabel": "visible", "public_label": "private-extra"},
    })
    text = render(model.details)
    assert "public_label='visible'" in text
    assert "public_label='[REDACTED]'" in text
    assert "private-extra" not in text

    data = SensitiveDetailsErrorData(additional_properties={"code": "private-error"})
    assert "additional_properties='[REDACTED]'" in render(data)
    assert "private-error" not in render(data)
    assert "additional_properties={}" in render(SensitiveDetailsErrorData(additional_properties={}))

    plain = ObjWithStringAdditionalProperties.model_validate({"normalField": "public-field", "extra": "public-extra"})
    assert "extra='public-extra'" in render(plain)
    assert "[REDACTED]" not in render(plain)


@pytest.mark.parametrize("render", [repr, str])
def test_models_named_like_typing_helpers(render):
    raw = {
        "nullableCode": "private-code",
        "classVar": {"label": "public-class-var"},
        "frozenSet": {"label": "public-frozen-set"},
    }
    model = SensitiveModel.model_validate(raw)
    assert isinstance(model.class_var, ClassVar)
    assert isinstance(model.frozen_set, FrozenSet)
    text = render(model)
    assert "nullable_code='[REDACTED]'" in text
    assert "private-code" not in text
    assert "label='public-class-var'" in text
    assert "label='public-frozen-set'" in text
    assert SensitiveModel.model_validate_json(model.model_dump_json(by_alias=True)) == model

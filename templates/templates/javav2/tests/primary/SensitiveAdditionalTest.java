package org.openapis.openapi;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Arrays;
import java.util.Collections;

import org.junit.jupiter.api.Test;
import org.openapis.openapi.models.errors.SensitiveBodyError;
import org.openapis.openapi.models.operations.SensitiveModelFieldsRequest;
import org.openapis.openapi.models.shared.SensitiveBodyPayload;
import org.openapis.openapi.models.shared.SensitiveBodyPlainLabel;
import org.openapis.openapi.models.shared.SensitiveModel;
import org.openapis.openapi.models.shared.TokensOrLabel;
import org.openapis.openapi.utils.JSON;

import com.fasterxml.jackson.databind.ObjectMapper;

public class SensitiveAdditionalTest {
    private final ObjectMapper mapper = JSON.getMapper();

    @Test
    public void masksFieldsWithoutChangingValues() throws Exception {
        String json = "{\"from\":\"private-source\",\"backupCode\":\"private-backup\","
                + "\"category\":\"silver\",\"nullableCode\":\"private-required\","
                + "\"optionalCode\":\"private-optional\",\"privateChoice\":\"private-choice\","
                + "\"privateNotes\":{\"note\":\"private-note\"}}";
        SensitiveModel model = mapper.readValue(json, SensitiveModel.class);
        String text = model.toString();
        for (String field : Arrays.asList("from", "backupCode", "category", "nullableCode",
                "optionalCode", "privateChoice", "privateNotes")) {
            assertTrue(text.contains(field + "=[REDACTED]"));
        }
        assertFalse(text.contains("private-"));
        assertFalse(text.contains("silver"));
        assertTrue(model.privateChoice().get().toString().contains("value=[REDACTED]"));
        assertEquals("private-source", model.from().get());
        String encoded = mapper.writeValueAsString(model);
        assertEquals(mapper.readTree(json), mapper.readTree(encoded));
        SensitiveModel copy = mapper.readValue(encoded, SensitiveModel.class);
        assertEquals(model, copy);
        assertEquals(model.hashCode(), copy.hashCode());
        assertNotEquals(model, copy.withFrom("different"));
    }

    @Test
    public void keepsNullAndUndefinedVisible() throws Exception {
        SensitiveModel model = mapper.readValue("{\"nullableCode\":null}", SensitiveModel.class);
        assertFalse(model.toString().contains("[REDACTED]"));
        assertTrue(model.toString().contains("from=null"));
        assertTrue(model.toString().contains("nullableCode=" + model.nullableCode()));
        assertTrue(model.toString().contains("optionalCode=" + model.optionalCode()));
        assertFalse(model.withOptionalCode(null).toString().contains("[REDACTED]"));
    }

    @Test
    public void respectsNestedModelBoundaries() throws Exception {
        String json = "{\"name\":\"public-name\",\"token\":\"private-token\","
                + "\"password\":\"private-password\",\"tokens\":[\"private-item\"],"
                + "\"nested\":{\"label\":\"public-label\",\"secret\":\"private-nested\"},"
                + "\"labels\":{\"visible\":\"public-visible\",\"extra\":\"private-extra\"},"
                + "\"whole\":{\"value\":\"private-whole\"},"
                + "\"unrelated\":{\"secret\":\"public-unrelated\"},"
                + "\"tree\":{\"children\":[{\"label\":\"public-leaf\",\"secret\":\"private-leaf\"}]}}";
        SensitiveBodyPayload model = mapper.readValue(json, SensitiveBodyPayload.class);
        assertTrue(model.whole().get().toString().contains("value=[REDACTED]"));
        for (TokensOrLabel choice : Arrays.asList(
                TokensOrLabel.of(Collections.singletonList("private-list")),
                TokensOrLabel.of(new SensitiveBodyPlainLabel().withLabel("private-label")))) {
            assertTrue(choice.toString().contains("value=[REDACTED]"));
            String text = model.withTokensOrLabel(choice).toString();
            assertFalse(text.contains("private-"));
            for (String field : Arrays.asList("password", "token", "tokens", "tokensOrLabel", "whole", "additionalProperties")) {
                assertTrue(text.contains(field + "=[REDACTED]"));
            }
            for (String visible : Arrays.asList("public-name", "public-label", "public-visible", "public-unrelated", "public-leaf")) {
                assertTrue(text.contains(visible));
            }
        }
    }

    @Test
    public void masksRequestAndErrorData() {
        String request = new SensitiveModelFieldsRequest("private-query").withPage(2L).toString();
        assertTrue(request.contains("ticketCode=[REDACTED]"));
        assertTrue(request.contains("page=2"));
        assertFalse(request.contains("private-query"));
        String data = new SensitiveBodyError.Data().withMessage("public-description").withSecret("private-detail").toString();
        assertTrue(data.contains("secret=[REDACTED]"));
        assertTrue(data.contains("public-description"));
        assertFalse(data.contains("private-detail"));
    }
}

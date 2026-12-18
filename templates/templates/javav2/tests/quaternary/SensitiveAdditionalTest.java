package org.openapis.quaternary.openapi;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Arrays;

import org.junit.jupiter.api.Test;
import org.openapis.quaternary.openapi.models.shared.SensitiveMarkedModel;
import org.openapis.quaternary.openapi.models.shared.SensitiveOptionalModel;
import org.openapis.quaternary.openapi.utils.JSON;

import com.fasterxml.jackson.databind.ObjectMapper;

public class SensitiveAdditionalTest {
    private final ObjectMapper mapper = JSON.getMapper();

    @Test
    public void masksPopulatedOptionalFields() throws Exception {
        String json = "{\"label\":\"public-label\",\"code\":\"private-code\",\"count\":0,"
                + "\"enabled\":false,\"nullableCode\":\"private-nullable\","
                + "\"marked\":{\"value\":\"private-value\"}}";
        SensitiveOptionalModel model = mapper.readValue(json, SensitiveOptionalModel.class);
        String text = model.toString();
        for (String field : Arrays.asList("code", "count", "enabled", "nullableCode", "marked")) {
            assertTrue(text.contains(field + "=[REDACTED]"), text);
        }
        assertTrue(text.contains("label=Optional[public-label]"), text);
        assertFalse(text.contains("private-"), text);
        assertFalse(text.contains("count=Optional[0]"), text);
        assertFalse(text.contains("enabled=Optional[false]"), text);
        assertEquals("private-code", model.code());
        assertEquals(mapper.readTree(json), mapper.readTree(mapper.writeValueAsString(model)));

        String marked = model.marked().toString();
        assertTrue(marked.contains("value=[REDACTED]"), marked);
        assertFalse(marked.contains("private-"), marked);
    }

    @Test
    public void keepsUnsetOptionalFieldsVisible() {
        String text = SensitiveOptionalModel.builder().build().toString();
        assertFalse(text.contains("[REDACTED]"), text);
        assertTrue(text.contains("code=Optional.empty"), text);
        assertTrue(text.contains("nullableCode=JsonNullable.undefined"), text);
        assertFalse(SensitiveMarkedModel.builder().build().toString().contains("[REDACTED]"));
    }
}

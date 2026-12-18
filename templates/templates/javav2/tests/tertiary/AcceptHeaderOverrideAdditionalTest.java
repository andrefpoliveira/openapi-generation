package org.openapis.tertiary.openapi;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.openapis.tertiary.openapi.models.components.ChatCompletionStream;
import org.openapis.tertiary.openapi.models.operations.AcceptOverrideLinkedAcceptEnum;
import org.openapis.tertiary.openapi.models.operations.AcceptOverrideLinkedResponse;
import org.openapis.tertiary.openapi.models.operations.AcceptOverrideMediaTypesAcceptEnum;
import org.openapis.tertiary.openapi.models.operations.AcceptOverrideMediaTypesAcceptEnum2;
import org.openapis.tertiary.openapi.models.operations.AcceptOverridePagedAcceptEnum;
import org.openapis.tertiary.openapi.models.operations.AcceptOverrideRetriedAcceptEnum;
import org.openapis.tertiary.openapi.models.operations.AcceptOverrideRetriedResponse;
import org.openapis.tertiary.openapi.models.operations.ChatAcceptEnum;
import org.openapis.tertiary.openapi.models.operations.ChatRequestBody;
import org.openapis.tertiary.openapi.models.operations.ChatResponse;
import org.openapis.tertiary.openapi.models.operations.ResponseBodyOptionalGetAcceptEnum;
import org.openapis.tertiary.openapi.models.operations.ResponseBodyOptionalGetResponse;
import org.openapis.tertiary.openapi.utils.EventStream;

public class AcceptHeaderOverrideAdditionalTest {

    private static final String OPTIONAL_DEFAULT_ACCEPT = "application/json;q=1, text/plain;q=0";
    private static final String PAGE_MEDIA_TYPE = "application/vnd.acme.page+json";

    private static final class Captured {
        final String query;
        final List<String> accept;

        Captured(HttpExchange exchange) {
            this.query = exchange.getRequestURI().getRawQuery();
            List<String> values = exchange.getRequestHeaders().get("Accept");
            this.accept = values == null
                    ? Collections.<String>emptyList()
                    : Collections.unmodifiableList(new ArrayList<>(values));
        }
    }

    private final List<Captured> captured = new CopyOnWriteArrayList<>();
    private final AtomicInteger retriedCalls = new AtomicInteger();
    private HttpServer server;
    private String baseUrl;
    private SDK sdk;

    @BeforeEach
    void startServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", this::handle);
        server.start();
        baseUrl = "http://127.0.0.1:" + server.getAddress().getPort();
        sdk = SDK.builder().serverURL(baseUrl).build();
    }

    @AfterEach
    void stopServer() {
        server.stop(0);
    }

    private void handle(HttpExchange exchange) throws IOException {
        Captured request = new Captured(exchange);
        captured.add(request);
        drain(exchange.getRequestBody());
        String accept = request.accept.isEmpty() ? "" : request.accept.get(0);
        String query = request.query == null ? "" : request.query;
        String path = exchange.getRequestURI().getPath();
        if (path.equals("/optional")) {
            if (accept.equals("text/plain")) {
                respond(exchange, 200, "text/plain", "Success");
            } else {
                respond(exchange, 200, "application/json", "{\"type\":\"obj1\",\"value\":\"JSON\"}");
            }
        } else if (path.equals("/acceptOverrides/mediaTypes")) {
            respond(exchange, 200, "application/json", "{\"name\":\"widget\"}");
        } else if (path.equals("/acceptOverrides/paged")) {
            String items = query.contains("page=1") ? "[1,2]" : query.contains("page=2") ? "[3]" : "[]";
            respond(exchange, 200, pageMediaType(accept), "{\"items\":" + items + "}");
        } else if (path.equals("/acceptOverrides/linked")) {
            if (query.contains("cursor=2")) {
                respond(exchange, 200, pageMediaType(accept), "{\"items\":[3],\"next\":null}");
            } else {
                respond(exchange, 200, pageMediaType(accept), "{\"items\":[1,2],\"next\":\"" + baseUrl
                        + "/acceptOverrides/linked?cursor=2\"}");
            }
        } else if (path.equals("/acceptOverrides/retried")) {
            if (retriedCalls.incrementAndGet() == 1) {
                respond(exchange, 503, "text/plain", "unavailable");
            } else {
                respond(exchange, 200, "text/plain", "ok");
            }
        } else if (path.equals("/eventstreams/chat")) {
            if (accept.equals("text/event-stream")) {
                respond(exchange, 200, "text/event-stream", "data: {\"content\":\"Hello\"}\n\n");
            } else {
                respond(exchange, 200, "application/json", "[{\"data\":{\"content\":\"Hello\"}}]");
            }
        } else {
            respond(exchange, 404, "text/plain", "not found");
        }
    }

    private static void drain(InputStream in) throws IOException {
        ByteArrayOutputStream sink = new ByteArrayOutputStream();
        byte[] buffer = new byte[1024];
        int n;
        while ((n = in.read(buffer)) != -1) {
            sink.write(buffer, 0, n);
        }
    }

    private static String pageMediaType(String accept) {
        return accept.equals(PAGE_MEDIA_TYPE) ? PAGE_MEDIA_TYPE : "application/json";
    }

    private static void respond(HttpExchange exchange, int status, String contentType, String body)
            throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", contentType);
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }

    private List<List<String>> acceptValues() {
        return captured.stream().map(c -> c.accept).collect(Collectors.toList());
    }

    private static List<String> single(String value) {
        return Collections.singletonList(value);
    }

    @Test
    void selectionDoesNotLeakIntoLaterCalls() {
        ResponseBodyOptionalGetResponse text = sdk.responseBodies().responseBodyOptionalGet()
                .serverURL(baseUrl)
                .acceptHeaderOverride(ResponseBodyOptionalGetAcceptEnum.TEXT_PLAIN)
                .call();
        ResponseBodyOptionalGetResponse json = sdk.responseBodies().responseBodyOptionalGet()
                .serverURL(baseUrl)
                .call();

        assertEquals(Arrays.asList(single("text/plain"), single(OPTIONAL_DEFAULT_ACCEPT)), acceptValues());
        assertEquals("Success", text.res().get());
        assertTrue(json.typedObject1().isPresent());
    }

    @Test
    void lastSelectionWins() {
        sdk.responseBodies().responseBodyOptionalGet()
                .serverURL(baseUrl)
                .acceptHeaderOverride(ResponseBodyOptionalGetAcceptEnum.TEXT_PLAIN)
                .acceptHeaderOverride(ResponseBodyOptionalGetAcceptEnum.APPLICATION_JSON)
                .call();

        assertEquals(Collections.singletonList(single("application/json")), acceptValues());
    }

    @Test
    void asyncSelection() {
        String res = sdk.toAsync().responseBodies().responseBodyOptionalGet()
                .serverURL(baseUrl)
                .acceptHeaderOverride(ResponseBodyOptionalGetAcceptEnum.TEXT_PLAIN)
                .call()
                .join()
                .res()
                .get();

        assertEquals(Collections.singletonList(single("text/plain")), acceptValues());
        assertEquals("Success", res);
    }

    @Test
    void selectionAppliesToEveryPage() {
        List<Long> items = sdk.acceptOverrides().acceptOverridePaged()
                .page(1L)
                .acceptHeaderOverride(AcceptOverridePagedAcceptEnum.APPLICATION_VND_ACME_PAGE_PLUS_JSON)
                .callAsStreamUnwrapped()
                .collect(Collectors.toList());

        assertEquals(Arrays.asList(1L, 2L, 3L), items);
        assertEquals(3, captured.size());
        for (Captured c : captured) {
            assertEquals(single(PAGE_MEDIA_TYPE), c.accept);
        }
    }

    @Test
    void asyncSelectionAppliesToEveryPage() {
        List<Long> items = sdk.toAsync().acceptOverrides().acceptOverridePaged()
                .page(1L)
                .acceptHeaderOverride(AcceptOverridePagedAcceptEnum.APPLICATION_VND_ACME_PAGE_PLUS_JSON)
                .callAsStreamUnwrapped()
                .join()
                .collect(Collectors.toList());

        assertEquals(Arrays.asList(1L, 2L, 3L), items);
        assertEquals(3, captured.size());
        for (Captured c : captured) {
            assertEquals(single(PAGE_MEDIA_TYPE), c.accept);
        }
    }

    @Test
    void selectionAppliesToNextPageUrl() {
        List<AcceptOverrideLinkedResponse> pages = sdk.acceptOverrides().acceptOverrideLinked()
                .acceptHeaderOverride(AcceptOverrideLinkedAcceptEnum.APPLICATION_VND_ACME_PAGE_PLUS_JSON)
                .callAsStream()
                .collect(Collectors.toList());

        assertEquals(2, pages.size());
        assertEquals(PAGE_MEDIA_TYPE, pages.get(1).contentType());
        assertEquals("cursor=2", captured.get(1).query);
        assertEquals(Arrays.asList(single(PAGE_MEDIA_TYPE), single(PAGE_MEDIA_TYPE)), acceptValues());
    }

    @Test
    void selectionAppliesToEveryRetryAttempt() {
        AcceptOverrideRetriedResponse res = sdk.acceptOverrides().acceptOverrideRetried()
                .acceptHeaderOverride(AcceptOverrideRetriedAcceptEnum.TEXT_PLAIN)
                .call();

        assertEquals(Arrays.asList(single("text/plain"), single("text/plain")), acceptValues());
        assertEquals("ok", res.res().get());
    }

    @Test
    void jsonAndEventStreamSelections() {
        ChatResponse json = sdk.eventstreams().chat()
                .serverURL(baseUrl)
                .request(ChatRequestBody.builder().prompt("hi").build())
                .acceptHeaderOverride(ChatAcceptEnum.APPLICATION_JSON)
                .call();
        ChatResponse stream = sdk.eventstreams().chat()
                .serverURL(baseUrl)
                .request(ChatRequestBody.builder().prompt("hi").build())
                .acceptHeaderOverride(ChatAcceptEnum.TEXT_EVENT_STREAM)
                .call();

        assertEquals(Arrays.asList(single("application/json"), single("text/event-stream")), acceptValues());
        assertEquals(1, json.chatCompletionResult().get().size());
        assertEquals(1, stream.events().toList().size());
    }

    @Test
    void asyncEventStreamSelection() {
        EventStream<ChatCompletionStream> events = sdk.toAsync().eventstreams().chat()
                .serverURL(baseUrl)
                .request(ChatRequestBody.builder().prompt("hi").build())
                .acceptHeaderOverride(ChatAcceptEnum.TEXT_EVENT_STREAM)
                .call()
                .join();

        assertEquals(Collections.singletonList(single("text/event-stream")), acceptValues());
        assertEquals(1, events.toList().size());
    }

    @Test
    void normalizedMediaTypesAndAllocatedNames() {
        assertEquals(
                Arrays.asList(
                        "text/json",
                        "application/json",
                        "application/vnd.acme+json",
                        "application/vnd-acme-json",
                        "application/vnd.acme.json",
                        "text/*",
                        "*/*"),
                Arrays.stream(AcceptOverrideMediaTypesAcceptEnum2.values())
                        .map(AcceptOverrideMediaTypesAcceptEnum2::value)
                        .collect(Collectors.toList()));

        sdk.acceptOverrides().acceptOverrideMediaTypes()
                .acceptHeaderOverride("query-value")
                .acceptOverrideMediaTypesAcceptEnum(AcceptOverrideMediaTypesAcceptEnum.FIRST)
                .acceptHeaderOverride2(AcceptOverrideMediaTypesAcceptEnum2.TEXT_JSON)
                .call();

        assertEquals(Collections.singletonList(single("text/json")), acceptValues());
        assertTrue(captured.get(0).query.contains("acceptHeaderOverride=query-value"));
        assertTrue(captured.get(0).query.contains("acceptOverrideMediaTypesAcceptEnum=first"));
    }
}

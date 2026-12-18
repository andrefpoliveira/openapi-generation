package org.openapis.openapi;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.openapis.openapi.models.operations.AcceptOverrideLinkedAcceptEnum;
import org.openapis.openapi.models.operations.AcceptOverrideMediaTypesAcceptEnum;
import org.openapis.openapi.models.operations.AcceptOverrideMediaTypesAcceptEnum2;
import org.openapis.openapi.models.operations.AcceptOverridePagedAcceptEnum;
import org.openapis.openapi.models.operations.AcceptOverridePagedResponse;
import org.openapis.openapi.models.operations.AcceptOverrideRetriedAcceptEnum;
import org.openapis.openapi.models.operations.AcceptOverrideUnionBodyAcceptEnum;
import org.openapis.openapi.models.operations.AcceptOverrideUnionBodyRequestBody;
import org.openapis.openapi.models.operations.ChatAcceptEnum;
import org.openapis.openapi.models.operations.ChatRequestBody;
import org.openapis.openapi.models.operations.ResponseBodyOptionalGetAcceptEnum;
import org.openapis.openapi.models.shared.AcceptOverrideWidget;
import reactor.core.publisher.Flux;

public class AcceptHeaderOverrideAdditionalTest {

    private static final String OPTIONAL_DEFAULT_ACCEPT = "application/json;q=1, text/plain;q=0";
    private static final String PAGED_DEFAULT_ACCEPT = "application/json;q=1, application/vnd.acme.page+json;q=0";
    private static final String PAGE_MEDIA_TYPE = "application/vnd.acme.page+json";

    private static final class Captured {
        final String path;
        final String query;
        final List<String> accept;
        final List<String> trace;

        Captured(HttpExchange exchange) {
            this.path = exchange.getRequestURI().getPath();
            this.query = exchange.getRequestURI().getRawQuery();
            this.accept = values(exchange, "Accept");
            this.trace = values(exchange, "X-Trace");
        }

        private static List<String> values(HttpExchange exchange, String name) {
            List<String> values = exchange.getRequestHeaders().get(name);
            return values == null ? List.of() : List.copyOf(values);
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
        exchange.getRequestBody().readAllBytes();
        String accept = request.accept.isEmpty() ? "" : request.accept.get(0);
        String query = request.query == null ? "" : request.query;
        switch (request.path) {
            case "/optional":
                if (accept.equals("text/plain")) {
                    respond(exchange, 200, "text/plain", "Success");
                } else {
                    respond(exchange, 200, "application/json", "{\"type\":\"obj1\",\"value\":\"JSON\"}");
                }
                return;
            case "/acceptOverrides/single":
            case "/acceptOverrides/mediaTypes":
                respond(exchange, 200, "application/json", "{\"name\":\"widget\"}");
                return;
            case "/acceptOverrides/unionBody":
                if (accept.equals("text/csv")) {
                    respond(exchange, 200, "text/csv", "name\nwidget");
                } else {
                    respond(exchange, 200, "application/json", "{\"name\":\"widget\"}");
                }
                return;
            case "/acceptOverrides/paged": {
                String items = query.contains("page=1") ? "[1,2]" : query.contains("page=2") ? "[3]" : "[]";
                respond(exchange, 200, pageMediaType(accept), "{\"items\":" + items + "}");
                return;
            }
            case "/acceptOverrides/linked":
                if (query.contains("cursor=2")) {
                    respond(exchange, 200, pageMediaType(accept), "{\"items\":[3],\"next\":null}");
                } else {
                    respond(exchange, 200, pageMediaType(accept), "{\"items\":[1,2],\"next\":\"" + baseUrl
                            + "/acceptOverrides/linked?cursor=2\"}");
                }
                return;
            case "/acceptOverrides/retried":
                if (retriedCalls.incrementAndGet() == 1) {
                    respond(exchange, 503, "text/plain", "unavailable");
                } else if (accept.equals("text/plain")) {
                    respond(exchange, 200, "text/plain", "ok");
                } else {
                    respond(exchange, 200, "application/json", "{\"name\":\"widget\"}");
                }
                return;
            case "/eventstreams/chat":
                if (accept.equals("text/event-stream")) {
                    respond(exchange, 200, "text/event-stream", "data: {\"content\":\"Hello\"}\n\n");
                } else {
                    respond(exchange, 200, "application/json", "[{\"data\":{\"content\":\"Hello\"}}]");
                }
                return;
            default:
                respond(exchange, 404, "text/plain", "not found");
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

    private Captured lastRequest() {
        return captured.get(captured.size() - 1);
    }

    @Test
    void defaultAcceptIsUnchangedWithoutSelection() {
        var res = sdk.responseBodies().responseBodyOptionalGet().serverURL(baseUrl).call();

        assertEquals(List.of(OPTIONAL_DEFAULT_ACCEPT), lastRequest().accept);
        assertEquals("JSON", res.typedObject1().orElseThrow().value());
    }

    @Test
    void selectionSendsOneUnweightedAcceptValue() {
        var res = sdk.responseBodies().responseBodyOptionalGet()
                .serverURL(baseUrl)
                .acceptHeaderOverride(ResponseBodyOptionalGetAcceptEnum.TEXT_PLAIN)
                .call();

        assertEquals(List.of("text/plain"), lastRequest().accept);
        assertEquals("text/plain", res.contentType());
        assertEquals("Success", res.res().orElseThrow());
    }

    @Test
    void selectionDoesNotLeakIntoLaterCalls() {
        sdk.responseBodies().responseBodyOptionalGet()
                .serverURL(baseUrl)
                .acceptHeaderOverride(ResponseBodyOptionalGetAcceptEnum.TEXT_PLAIN)
                .call();
        var res = sdk.responseBodies().responseBodyOptionalGet().serverURL(baseUrl).call();

        assertEquals(List.of(List.of("text/plain"), List.of(OPTIONAL_DEFAULT_ACCEPT)), acceptValues());
        assertTrue(res.typedObject1().isPresent());
    }

    @Test
    void selectionReplacesRawAcceptInEitherOrder() {
        sdk.responseBodies().responseBodyOptionalGet()
                .serverURL(baseUrl)
                .header("ACCEPT", "application/xml")
                .acceptHeaderOverride(ResponseBodyOptionalGetAcceptEnum.TEXT_PLAIN)
                .call();
        sdk.responseBodies().responseBodyOptionalGet()
                .serverURL(baseUrl)
                .acceptHeaderOverride(ResponseBodyOptionalGetAcceptEnum.TEXT_PLAIN)
                .header("accept", "application/xml")
                .call();

        assertEquals(List.of(List.of("text/plain"), List.of("text/plain")), acceptValues());
    }

    @Test
    void lastSelectionWins() {
        sdk.responseBodies().responseBodyOptionalGet()
                .serverURL(baseUrl)
                .acceptHeaderOverride(ResponseBodyOptionalGetAcceptEnum.APPLICATION_JSON)
                .acceptHeaderOverride(ResponseBodyOptionalGetAcceptEnum.TEXT_PLAIN)
                .call();

        assertEquals(List.of("text/plain"), lastRequest().accept);
    }

    @Test
    void selectionKeepsUnrelatedHeaders() {
        sdk.responseBodies().responseBodyOptionalGet()
                .serverURL(baseUrl)
                .header("X-Trace", "abc")
                .acceptHeaderOverride(ResponseBodyOptionalGetAcceptEnum.TEXT_PLAIN)
                .call();

        assertEquals(List.of("text/plain"), lastRequest().accept);
        assertEquals(List.of("abc"), lastRequest().trace);
    }

    @Test
    void rawAcceptReplacesGeneratedDefault() {
        sdk.responseBodies().responseBodyOptionalGet()
                .serverURL(baseUrl)
                .header("Accept", "text/plain")
                .call();
        sdk.acceptOverrides().acceptOverrideSingle().call();
        sdk.acceptOverrides().acceptOverrideSingle().header("aCCept", "application/problem+json").call();

        assertEquals(
                List.of(List.of("text/plain"), List.of("application/json"), List.of("application/problem+json")),
                acceptValues());
    }

    @Test
    void directCallKeepsGeneratedDefault() {
        AcceptOverridePagedResponse res = sdk.acceptOverrides().acceptOverridePaged(1L);

        assertEquals(List.of(PAGED_DEFAULT_ACCEPT), lastRequest().accept);
        assertEquals(List.of(1L, 2L), res.acceptOverridePage().orElseThrow().items());
    }

    @Test
    void asyncSelection() {
        var res = sdk.async().responseBodies().responseBodyOptionalGet()
                .serverURL(baseUrl)
                .acceptHeaderOverride(ResponseBodyOptionalGetAcceptEnum.TEXT_PLAIN)
                .call()
                .join();

        assertEquals(List.of("text/plain"), lastRequest().accept);
        assertEquals("Success", res.res().orElseThrow());
    }

    @Test
    void selectionOnOperationWithUnionBody() {
        var csv = sdk.acceptOverrides().acceptOverrideUnionBody()
                .request(AcceptOverrideUnionBodyRequestBody.of("widget"))
                .acceptHeaderOverride(AcceptOverrideUnionBodyAcceptEnum.TEXT_CSV)
                .call();
        var json = sdk.acceptOverrides().acceptOverrideUnionBody()
                .request(AcceptOverrideUnionBodyRequestBody.of(AcceptOverrideWidget.builder().name("widget").build()))
                .call();

        assertEquals(
                List.of(List.of("text/csv"), List.of("application/json;q=1, text/csv;q=0")),
                acceptValues());
        assertEquals("name\nwidget", csv.res().orElseThrow());
        assertEquals("widget", json.acceptOverrideWidget().orElseThrow().name());
    }

    @Test
    void selectionAppliesToEveryPage() {
        List<Long> items = sdk.acceptOverrides().acceptOverridePaged()
                .page(1L)
                .acceptHeaderOverride(AcceptOverridePagedAcceptEnum.APPLICATION_VND_ACME_PAGE_PLUS_JSON)
                .callAsStreamUnwrapped()
                .collect(Collectors.toList());

        assertEquals(List.of(1L, 2L, 3L), items);
        assertEquals(3, captured.size());
        captured.forEach(c -> assertEquals(List.of(PAGE_MEDIA_TYPE), c.accept));
    }

    @Test
    void asyncSelectionAppliesToEveryPage() {
        List<Long> items = Flux.from(sdk.async().acceptOverrides().acceptOverridePaged()
                        .page(1L)
                        .acceptHeaderOverride(AcceptOverridePagedAcceptEnum.APPLICATION_VND_ACME_PAGE_PLUS_JSON)
                        .callAsPublisherUnwrapped())
                .collectList()
                .block();

        assertEquals(List.of(1L, 2L, 3L), items);
        assertEquals(3, captured.size());
        captured.forEach(c -> assertEquals(List.of(PAGE_MEDIA_TYPE), c.accept));
    }

    @Test
    void selectionAppliesToNextPageUrl() {
        var pages = sdk.acceptOverrides().acceptOverrideLinked()
                .acceptHeaderOverride(AcceptOverrideLinkedAcceptEnum.APPLICATION_VND_ACME_PAGE_PLUS_JSON)
                .callAsStream()
                .collect(Collectors.toList());

        assertEquals(2, pages.size());
        assertEquals(PAGE_MEDIA_TYPE, pages.get(1).contentType());
        assertEquals("cursor=2", captured.get(1).query);
        assertEquals(List.of(List.of(PAGE_MEDIA_TYPE), List.of(PAGE_MEDIA_TYPE)), acceptValues());
    }

    @Test
    void selectionAppliesToEveryRetryAttempt() {
        var res = sdk.acceptOverrides().acceptOverrideRetried()
                .acceptHeaderOverride(AcceptOverrideRetriedAcceptEnum.TEXT_PLAIN)
                .call();

        assertEquals(List.of(List.of("text/plain"), List.of("text/plain")), acceptValues());
        assertEquals("ok", res.res().orElseThrow());
    }

    @Test
    void jsonAndEventStreamSelections() {
        var json = sdk.eventstreams().chat()
                .serverURL(baseUrl)
                .request(ChatRequestBody.builder().prompt("hi").build())
                .acceptHeaderOverride(ChatAcceptEnum.APPLICATION_JSON)
                .call();
        var stream = sdk.eventstreams().chat()
                .serverURL(baseUrl)
                .request(ChatRequestBody.builder().prompt("hi").build())
                .acceptHeaderOverride(ChatAcceptEnum.TEXT_EVENT_STREAM)
                .call();

        assertEquals(List.of(List.of("application/json"), List.of("text/event-stream")), acceptValues());
        assertEquals(1, json.chatCompletionResult().orElseThrow().size());
        assertEquals(1, stream.events().toList().size());
    }

    @Test
    void asyncJsonAndEventStreamSelections() {
        var json = sdk.async().eventstreams().chat()
                .serverURL(baseUrl)
                .request(ChatRequestBody.builder().prompt("hi").build())
                .acceptHeaderOverride(ChatAcceptEnum.APPLICATION_JSON)
                .call()
                .body()
                .join();
        var events = Flux.from(sdk.async().eventstreams().chat()
                        .serverURL(baseUrl)
                        .request(ChatRequestBody.builder().prompt("hi").build())
                        .acceptHeaderOverride(ChatAcceptEnum.TEXT_EVENT_STREAM)
                        .call())
                .collectList()
                .block();

        assertEquals(List.of(List.of("application/json"), List.of("text/event-stream")), acceptValues());
        assertEquals(1, json.chatCompletionResult().orElseThrow().size());
        assertEquals(1, events.size());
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
                .acceptHeaderOverride2(AcceptOverrideMediaTypesAcceptEnum2.ANY_ANY)
                .call();

        assertEquals(List.of("*/*"), lastRequest().accept);
        assertTrue(lastRequest().query.contains("acceptHeaderOverride=query-value"));
        assertTrue(lastRequest().query.contains("acceptOverrideMediaTypesAcceptEnum=first"));
    }
}

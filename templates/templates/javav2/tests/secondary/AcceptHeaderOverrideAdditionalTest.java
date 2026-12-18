package org.openapis.secondary.openapi;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.openapis.secondary.openapi.models.operations.AcceptOverridePagedAcceptEnum;

public class AcceptHeaderOverrideAdditionalTest {

    private static final String PAGE_MEDIA_TYPE = "application/vnd.acme.page+json";

    private final List<List<String>> accepts = new CopyOnWriteArrayList<>();
    private HttpServer server;
    private SDK sdk;

    @BeforeEach
    void startServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", this::handle);
        server.start();
        sdk = SDK.builder().serverURL("http://127.0.0.1:" + server.getAddress().getPort()).build();
    }

    @AfterEach
    void stopServer() {
        server.stop(0);
    }

    private void handle(HttpExchange exchange) throws IOException {
        List<String> accept = exchange.getRequestHeaders().get("Accept");
        accepts.add(accept == null ? List.of() : List.copyOf(accept));
        exchange.getRequestBody().readAllBytes();
        String query = exchange.getRequestURI().getRawQuery();
        String items = query == null ? "[]"
                : query.contains("page=1") ? "[1,2]"
                : query.contains("page=2") ? "[3]"
                : "[]";
        byte[] bytes = ("{\"items\":" + items + "}").getBytes(StandardCharsets.UTF_8);
        String contentType = accept != null && accept.contains(PAGE_MEDIA_TYPE) ? PAGE_MEDIA_TYPE : "application/json";
        exchange.getResponseHeaders().add("Content-Type", contentType);
        exchange.sendResponseHeaders(200, bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }

    @Test
    @Timeout(value = 15, unit = TimeUnit.SECONDS)
    void asyncSelectionAppliesToEveryPage() throws Exception {
        List<Long> items = sdk.toAsync().acceptOverrides().acceptOverridePaged()
                .page(1L)
                .acceptHeaderOverride(AcceptOverridePagedAcceptEnum.APPLICATION_VND_ACME_PAGE_PLUS_JSON)
                .callAsStreamUnwrapped()
                .get(10, TimeUnit.SECONDS)
                .collect(Collectors.toList());

        assertEquals(List.of(1L, 2L, 3L), items);
        assertEquals(List.of(List.of(PAGE_MEDIA_TYPE), List.of(PAGE_MEDIA_TYPE), List.of(PAGE_MEDIA_TYPE)), accepts);
    }
}

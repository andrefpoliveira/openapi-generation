# SDK

## Overview

This document will show case as many of our features as possible in as little operations/models as possible.
This will then generate a SDK that we can more easily review than the test SDKs based on uber.yaml spec.

Speakeasy Docs
<https://speakeasy.com/docs>

### Available Operations

* [OperationWithLeadingAndTrailingUnderscores](#operationwithleadingandtrailingunderscores)
* [PostFile](#postfile) - Post File
* [GetPolymorphism](#getpolymorphism)
* [GetUnionErrors](#getunionerrors)
* [GetRequestBodyFlattenedAway](#getrequestbodyflattenedaway)
* [GetFullyFlattenedRequest](#getfullyflattenedrequest)
* [CreateWithUnion](#createwithunion) - Create with discriminated union request body
* [TestEndpoint](#testendpoint)
* [CreateUser](#createuser) - Create User
* [GetUser](#getuser) - Get User
* [UpdateUser](#updateuser) - Update User
* [DeleteUser](#deleteuser) - Delete User
* [Login](#login) - Login
* [Validate](#validate) - Validate
* [Chat](#chat)
* [GetBinaryDefaultResponse](#getbinarydefaultresponse)
* [TestEnumFormats](#testenumformats) - Test x-speakeasy-enums in different formats
* [BinaryAndStringUpload](#binaryandstringupload)
* [GetErrorInUnion](#geterrorinunion)
* [GetDuplicateExportCollision](#getduplicateexportcollision) - Tests that a spec-defined error type colliding with a built-in SDK error name does not cause TS2308
* [GetNamedPrimitiveUnion](#getnamedprimitiveunion) - Test named primitive union options using title and x-speakeasy-name-override
* [GetEmptyObjectError](#getemptyobjecterror) - Get Empty Object Error
* [UrlValidationStressTest](#urlvalidationstresstest)
* [ParenthesesInPathAllowed](#parenthesesinpathallowed) - A string with {{ double braces }} and { single braces }
and \{\{ escaped curlies \}\} and `backticks`.
and \`escaped backticks\` and double slashes\\
and 'single quotes' and "double quotes".
and  \'escaped single quotes\' and \"escaped double quotes\".

* [GetNestedIntegerString](#getnestedintegerstring) - Test nested struct with integer:string tag
* [RenderAsset](#renderasset) - Render Asset
* [GetAsset](#getasset) - Get Asset
* [GetPositionalDefault](#getpositionaldefault) - Get an item with a default path identifier
* [GetErrorOnlyExample](#geterroronlyexample) - Operation with example only on error response

## OperationWithLeadingAndTrailingUnderscores

### Example Usage

<!-- UsageSnippet language="csharp" operationID="_operation_with_leading_and_trailing_underscores_" method="get" path="/test_operation_id_with_underscores" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

var res = await sdk.OperationWithLeadingAndTrailingUnderscoresAsync(qp1: "renamed");

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      | Example                                                                                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `qp1`                                                                                                                                                                                                                            | *string*                                                                                                                                                                                                                         | :heavy_check_mark:                                                                                                                                                                                                               | This parameter will not be filled in with the queryParam1 global because it uses x-speakeasy-name-override which results in a non-matching name.                                                                                 | renamed                                                                                                                                                                                                                          |
| `options`                                                                                                                                                                                                                        | `OperationWithLeadingAndTrailingUnderscoresOptions`                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |                                                                                                                                                                                                                                  |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |                                                                                                                                                                                                                                  |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |                                                                                                                                                                                                                                  |

### Response

**[OperationWithLeadingAndTrailingUnderscoresResponse](../..//OperationWithLeadingAndTrailingUnderscoresResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## PostFile

This is a test endpoint.
It has a description.

### Example Usage

<!-- UsageSnippet language="csharp" operationID="postFile" method="post" path="/file" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

var res = await sdk.PostFileAsync(body: new PostFileRequest() {
    Upload = new Speakeasy.OpenAPI.Models.File() {
        FileName = "example.file",
        Content = System.IO.File.ReadAllBytes("example.file"),
    },
});

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `body`                                                                                                                                                                                                                           | [PostFileRequest](../../PostFileRequest.md)                                                                                                                                                                                      | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `options`                                                                                                                                                                                                                        | `PostFileOptions`                                                                                                                                                                                                                | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[PostFileResponse](../..//PostFileResponse.md)**

### Errors

| Error Type       | Status Code      | Content Type     |
| ---------------- | ---------------- | ---------------- |
| ErrorsError      | 415, 4XX         | application/json |
| ErrorsError      | 5XX              | application/json |

## GetPolymorphism

### Example Usage

<!-- UsageSnippet language="csharp" operationID="getPolymorphism" method="get" path="/polymorphism" -->
```csharp
using Speakeasy.OpenAPI;

var sdk = new SDK();

var res = await sdk.GetPolymorphismAsync();

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `options`                                                                                                                                                                                                                        | `GetPolymorphismOptions`                                                                                                                                                                                                         | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[GetPolymorphismResponse](../..//GetPolymorphismResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## GetUnionErrors

### Example Usage

<!-- UsageSnippet language="csharp" operationID="getUnionErrors" method="get" path="/unionErrors" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

GetUnionErrorsResponse? res = await sdk.GetUnionErrorsAsync(page: 12);

while(res != null)
{
    // handle items

    res = await res.Next!();
}
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      | Example                                                                                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `page`                                                                                                                                                                                                                           | *long*                                                                                                                                                                                                                           | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              | 12                                                                                                                                                                                                                               |
| `options`                                                                                                                                                                                                                        | `GetUnionErrorsOptions`                                                                                                                                                                                                          | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |                                                                                                                                                                                                                                  |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |                                                                                                                                                                                                                                  |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |                                                                                                                                                                                                                                  |

### Response

**[GetUnionErrorsResponse](../..//GetUnionErrorsResponse.md)**

### Errors

| Error Type       | Status Code      | Content Type     |
| ---------------- | ---------------- | ---------------- |
| ErrorsError      | 404              | application/json |
| ErrorType1       | 500              | application/json |
| ErrorType2       | 500              | application/json |
| TaggedError1     | 4XX              | application/json |
| TaggedError2     | 4XX              | application/json |
| SDKException     | 5XX              | \*/\*            |

## GetRequestBodyFlattenedAway

### Example Usage

<!-- UsageSnippet language="csharp" operationID="getRequestBodyFlattenedAway" method="get" path="/requestBodyFlattenedAway" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK(loneQueryParam: "<value>");

var res = await sdk.GetRequestBodyFlattenedAwayAsync();

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `options`                                                                                                                                                                                                                        | `GetRequestBodyFlattenedAwayOptions`                                                                                                                                                                                             | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.LoneQueryParam`                                                                                                                                                                                                         | *string?*                                                                                                                                                                                                                        | :heavy_minus_sign:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[GetRequestBodyFlattenedAwayResponse](../..//GetRequestBodyFlattenedAwayResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## GetFullyFlattenedRequest

### Example Usage

<!-- UsageSnippet language="csharp" operationID="getFullyFlattenedRequest" method="post" path="/fullyFlattenedRequest" example="namedExampleThatIsntMatchedAcrossDifferentExamples" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK(security: new Security() {
    Option6 = new SecurityOption6() {
        ClientID = "<YOUR_CLIENT_ID_HERE>",
        ClientSecret = "<YOUR_CLIENT_SECRET_HERE>",
        TokenURL = "/clientcredentials/token",
    },
});

var res = await sdk.GetFullyFlattenedRequestAsync(
    lang: "en",
    body: new GetFullyFlattenedRequestRequestBody() {
        Name = "<value>",
    }
);

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lang`                                                                                                                                                                                                                           | *string*                                                                                                                                                                                                                         | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `body`                                                                                                                                                                                                                           | [GetFullyFlattenedRequestRequestBody](../../GetFullyFlattenedRequestRequestBody.md)                                                                                                                                              | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `options`                                                                                                                                                                                                                        | `GetFullyFlattenedRequestOptions`                                                                                                                                                                                                | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.MaxLength`                                                                                                                                                                                                              | *long?*                                                                                                                                                                                                                          | :heavy_minus_sign:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[GetFullyFlattenedRequestResponse](../..//GetFullyFlattenedRequestResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## CreateWithUnion

Test CLI generation for discriminated unions with dot-notation flags

### Example Usage

<!-- UsageSnippet language="csharp" operationID="createWithUnion" method="post" path="/unionRequestBody" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

var res = await sdk.CreateWithUnionAsync(body: new ShapeRequest() {
    Name = "<value>",
    Shape = Shape.CreateRectangle(
        new Rectangle() {
            Type = "rectangle",
            Width = 3125.73D,
            Height = 922.51D,
        }
    ),
});

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `body`                                                                                                                                                                                                                           | [ShapeRequest](../../ShapeRequest.md)                                                                                                                                                                                            | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `options`                                                                                                                                                                                                                        | `CreateWithUnionOptions`                                                                                                                                                                                                         | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.DryRun`                                                                                                                                                                                                                 | *bool?*                                                                                                                                                                                                                          | :heavy_minus_sign:                                                                                                                                                                                                               | If true, validates without creating                                                                                                                                                                                              |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[CreateWithUnionResponse](../..//CreateWithUnionResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## TestEndpoint

### Example Usage

<!-- UsageSnippet language="csharp" operationID="testEndpoint" method="post" path="/test/endpoint/{testName}" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

var res = await sdk.TestEndpointAsync(
    testName: "<value>",
    body: new TestEndpointRequestBody() {
        Test = "<value>",
    }
);

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `testName`                                                                                                                                                                                                                       | *string*                                                                                                                                                                                                                         | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `body`                                                                                                                                                                                                                           | [TestEndpointRequestBody](../../TestEndpointRequestBody.md)                                                                                                                                                                      | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `options`                                                                                                                                                                                                                        | `TestEndpointOptions`                                                                                                                                                                                                            | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[TestEndpointResponse](../..//TestEndpointResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## CreateUser

Creates a new user in the system. Multiple named examples demonstrate
different pairing scenarios for documentation generation.


### Example Usage: paired-example

<!-- UsageSnippet language="csharp" operationID="createUser" method="put" path="/user" example="paired-example" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

var res = await sdk.CreateUserAsync(body: new BaseUser() {
    Email = "paired@example.com",
    FirstName = "John",
});

// handle response
```
### Example Usage: request-only

<!-- UsageSnippet language="csharp" operationID="createUser" method="put" path="/user" example="request-only" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

var res = await sdk.CreateUserAsync(body: new BaseUser() {
    Email = "request-only@example.com",
});

// handle response
```
### Example Usage: response-only

<!-- UsageSnippet language="csharp" operationID="createUser" method="put" path="/user" example="response-only" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

var res = await sdk.CreateUserAsync(body: new BaseUser() {
    Id = "8ffac18c-7d88-4879-b057-e5f45b9ce7de",
    Email = "Virginie47@gmail.com",
    Gender = Gender.Other,
});

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `body`                                                                                                                                                                                                                           | [BaseUser](../../BaseUser.md)                                                                                                                                                                                                    | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `options`                                                                                                                                                                                                                        | `CreateUserOptions`                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[CreateUserResponse](../..//CreateUserResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## GetUser

Get User

### Example Usage

<!-- UsageSnippet language="csharp" operationID="getUser" method="get" path="/user/{id}" example="success" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

var res = await sdk.GetUserAsync(id: "<id>");

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                                                                                                                                                                                                                             | *string*                                                                                                                                                                                                                         | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `options`                                                                                                                                                                                                                        | `GetUserOptions`                                                                                                                                                                                                                 | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[GetUserResponse](../..//GetUserResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## UpdateUser

Update User

### Example Usage

<!-- UsageSnippet language="csharp" operationID="updateUser" method="post" path="/user/{id}" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

var res = await sdk.UpdateUserAsync(
    id: "<id>",
    body: new User() {
        Id = "8ffac18c-7d88-4879-b057-e5f45b9ce7de",
        Email = "Joanny.Feeney@gmail.com",
        Gender = Gender.Other,
    }
);

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                                                                                                                                                                                                                             | *string*                                                                                                                                                                                                                         | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `body`                                                                                                                                                                                                                           | [User](../../User.md)                                                                                                                                                                                                            | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `options`                                                                                                                                                                                                                        | `UpdateUserOptions`                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[UpdateUserResponse](../..//UpdateUserResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## DeleteUser

Delete User

### Example Usage

<!-- UsageSnippet language="csharp" operationID="deleteUser" method="delete" path="/user/{id}" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

var res = await sdk.DeleteUserAsync(id: "<id>");

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                                                                                                                                                                                                                             | *string*                                                                                                                                                                                                                         | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `options`                                                                                                                                                                                                                        | `DeleteUserOptions`                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[DeleteUserResponse](../..//DeleteUserResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## Login

Login

### Example Usage

<!-- UsageSnippet language="csharp" operationID="login" method="get" path="/auth/login" -->
```csharp
using Speakeasy.OpenAPI;

var sdk = new SDK();

var res = await sdk.LoginAsync();

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `options`                                                                                                                                                                                                                        | `LoginOptions`                                                                                                                                                                                                                   | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[LoginResponse](../..//LoginResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## Validate

Validate

### Example Usage

<!-- UsageSnippet language="csharp" operationID="validate" method="get" path="/auth/validate" -->
```csharp
using Speakeasy.OpenAPI;

var sdk = new SDK();

var res = await sdk.ValidateAsync();

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `options`                                                                                                                                                                                                                        | `ValidateOptions`                                                                                                                                                                                                                | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[ValidateResponse](../..//ValidateResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## Chat

### Example Usage

<!-- UsageSnippet language="csharp" operationID="chat" method="post" path="/chat" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

var res = await sdk.ChatAsync(body: ChatRequest.CreateChatAgentRequest(
    new ChatAgentRequest() {
        Agent = "<value>",
        Prompt = "<value>",
    }
));

// Handle event stream response
if (res.ChatStream != null)
{
    await foreach (ChatStream eventData in res.ChatStream)
    {
        // handle eventData
    }
}
// Handle JSON response
else if (res.Object != null)
{
    // handle JSON response
    var jsonResponse = res.Object;
}
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `body`                                                                                                                                                                                                                           | [ChatRequest](../../ChatRequest.md)                                                                                                                                                                                              | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `options`                                                                                                                                                                                                                        | `ChatOptions`                                                                                                                                                                                                                    | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `options.AcceptHeaderOverride`                                                                                                                                                                                                   | *ChatAcceptEnum?*                                                                                                                                                                                                                | :heavy_minus_sign:                                                                                                                                                                                                               | The response content type to request. It is sent as the only Accept header value, in place of the default list of every response content type of the operation.                                                                  |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[ChatResponse](../..//ChatResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## GetBinaryDefaultResponse

### Example Usage

<!-- UsageSnippet language="csharp" operationID="getBinaryDefaultResponse" method="get" path="/binaryDefaultResponse" -->
```csharp
using Speakeasy.OpenAPI;

var sdk = new SDK();

var res = await sdk.GetBinaryDefaultResponseAsync();

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `options`                                                                                                                                                                                                                        | `GetBinaryDefaultResponseOptions`                                                                                                                                                                                                | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[GetBinaryDefaultResponseResponse](../..//GetBinaryDefaultResponseResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## TestEnumFormats

This endpoint tests the x-speakeasy-enums extension in both array and map formats,
including partial map coverage and both string and integer enum types.

### Example Usage

<!-- UsageSnippet language="csharp" operationID="testEnumFormats" method="post" path="/enumFormats" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

var res = await sdk.TestEnumFormatsAsync(body: new TestEnumFormatsRequest() {
    StringArrayFormat = StringArrayFormat.AwaitingReviewProcess,
    StringMapFormat = StringMapFormat.ModerateImportanceLevel,
    StringPartialMapFormat = StringPartialMapFormat.InitialDraftVersion,
    IntegerMapFormat = IntegerMapFormat.SuccessfulOperationComplete,
    IntegerPartialMapFormat = IntegerPartialMapFormat.PrimaryFirstOption,
});

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `body`                                                                                                                                                                                                                           | [TestEnumFormatsRequest](../../TestEnumFormatsRequest.md)                                                                                                                                                                        | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `options`                                                                                                                                                                                                                        | `TestEnumFormatsOptions`                                                                                                                                                                                                         | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[TestEnumFormatsResponse](../..//TestEnumFormatsResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## BinaryAndStringUpload

### Example Usage

<!-- UsageSnippet language="csharp" operationID="binaryAndStringUpload" method="post" path="/binaryAndStringUpload" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

var res = await sdk.BinaryAndStringUploadAsync(body: new BinaryAndStringUploadRequest() {
    Binary = System.IO.File.ReadAllBytes("test.json"),
    String = System.IO.File.ReadAllText("test.json"),
});

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `body`                                                                                                                                                                                                                           | [BinaryAndStringUploadRequest](../../BinaryAndStringUploadRequest.md)                                                                                                                                                            | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `options`                                                                                                                                                                                                                        | `BinaryAndStringUploadOptions`                                                                                                                                                                                                   | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[BinaryAndStringUploadResponse](../..//BinaryAndStringUploadResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## GetErrorInUnion

### Example Usage

<!-- UsageSnippet language="csharp" operationID="getErrorInUnion" method="get" path="/errorInUnion" -->
```csharp
using Speakeasy.OpenAPI;

var sdk = new SDK();

var res = await sdk.GetErrorInUnionAsync();

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `options`                                                                                                                                                                                                                        | `GetErrorInUnionOptions`                                                                                                                                                                                                         | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[GetErrorInUnionResponse](../..//GetErrorInUnionResponse.md)**

### Errors

| Error Type       | Status Code      | Content Type     |
| ---------------- | ---------------- | ---------------- |
| ErrorsError      | 500              | application/json |
| TaggedError1     | 500              | application/json |
| SDKException     | 4XX, 5XX         | \*/\*            |

## GetDuplicateExportCollision

Tests that a spec-defined error type colliding with a built-in SDK error name does not cause TS2308

### Example Usage

<!-- UsageSnippet language="csharp" operationID="getDuplicateExportCollision" method="get" path="/duplicateExportCollision" -->
```csharp
using Speakeasy.OpenAPI;

var sdk = new SDK();

var res = await sdk.GetDuplicateExportCollisionAsync();

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `options`                                                                                                                                                                                                                        | `GetDuplicateExportCollisionOptions`                                                                                                                                                                                             | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[GetDuplicateExportCollisionResponse](../..//GetDuplicateExportCollisionResponse.md)**

### Errors

| Error Type          | Status Code         | Content Type        |
| ------------------- | ------------------- | ------------------- |
| RequestTimeoutError | 408                 | application/json    |
| SDKException        | 4XX, 5XX            | \*/\*               |

## GetNamedPrimitiveUnion

Test named primitive union options using title and x-speakeasy-name-override

### Example Usage

<!-- UsageSnippet language="csharp" operationID="getNamedPrimitiveUnion" method="get" path="/namedPrimitiveUnion" -->
```csharp
using Speakeasy.OpenAPI;

var sdk = new SDK();

var res = await sdk.GetNamedPrimitiveUnionAsync();

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `options`                                                                                                                                                                                                                        | `GetNamedPrimitiveUnionOptions`                                                                                                                                                                                                  | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[GetNamedPrimitiveUnionResponse](../..//GetNamedPrimitiveUnionResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## GetEmptyObjectError

This endpoint tests the behavior when an error response has an empty object schema.

### Example Usage

<!-- UsageSnippet language="csharp" operationID="getEmptyObjectError" method="get" path="/emptyObjectError" -->
```csharp
using Speakeasy.OpenAPI;

var sdk = new SDK();

var res = await sdk.GetEmptyObjectErrorAsync();

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `options`                                                                                                                                                                                                                        | `GetEmptyObjectErrorOptions`                                                                                                                                                                                                     | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[GetEmptyObjectErrorResponse](../..//GetEmptyObjectErrorResponse.md)**

### Errors

| Error Type              | Status Code             | Content Type            |
| ----------------------- | ----------------------- | ----------------------- |
| FailedResponseException | 500                     | application/json        |
| SDKException            | 4XX, 5XX                | \*/\*                   |

## UrlValidationStressTest

### Example Usage

<!-- UsageSnippet language="csharp" operationID="urlValidationStressTest" method="get" path="/AZaz09-._~!$&'*+,;=:@/%20%25/-._~!$&'()*+,;=:@" -->
```csharp
using Speakeasy.OpenAPI;

var sdk = new SDK();

var res = await sdk.UrlValidationStressTestAsync();

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `options`                                                                                                                                                                                                                        | `UrlValidationStressTestOptions`                                                                                                                                                                                                 | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[UrlValidationStressTestResponse](../..//UrlValidationStressTestResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## ParenthesesInPathAllowed

A string with {{ double braces }} and { single braces }
and \{\{ escaped curlies \}\} and `backticks`.
and \`escaped backticks\` and double slashes\\
and 'single quotes' and "double quotes".
and  \'escaped single quotes\' and \"escaped double quotes\".


### Example Usage

<!-- UsageSnippet language="csharp" operationID="parenthesesInPathAllowed" method="post" path="/jobs/job({id})" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

var res = await sdk.ParenthesesInPathAllowedAsync(
    id: "<id>",
    body: new TemplateBracesTest() {
        FieldWithBracesInDescription = @"A string with {{ double braces }} and { single braces }
        and \{\{ escaped curlies \}\} and `backticks`.
        and \`escaped backticks\` and double slashes\\
        and 'single quotes' and ""double quotes"".
        and  \'escaped single quotes\' and \""escaped double quotes\"".
        ",
        FieldWithBracesInTitle = @"A string with {{ double braces }} and { single braces }
        and \{\{ escaped curlies \}\} and `backticks`.
        and \`escaped backticks\` and double slashes\\
        and 'single quotes' and ""double quotes"".
        and  \'escaped single quotes\' and \""escaped double quotes\"".
        ",
        FieldWithBracesInExample = @"A string with {{ double braces }} and { single braces }
        and \{\{ escaped curlies \}\} and `backticks`.
        and \`escaped backticks\` and double slashes\\
        and 'single quotes' and ""double quotes"".
        and  \'escaped single quotes\' and \""escaped double quotes\"".
        ",
    }
);

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                                                                                                                                                                                                                             | *string*                                                                                                                                                                                                                         | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `body`                                                                                                                                                                                                                           | [TemplateBracesTest](../../TemplateBracesTest.md)                                                                                                                                                                                | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `options`                                                                                                                                                                                                                        | `ParenthesesInPathAllowedOptions`                                                                                                                                                                                                | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[ParenthesesInPathAllowedResponse](../..//ParenthesesInPathAllowedResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## GetNestedIntegerString

This endpoint tests the behavior when a deeply nested struct contains
an integer field that should be unmarshaled from a string.

### Example Usage

<!-- UsageSnippet language="csharp" operationID="getNestedIntegerString" method="get" path="/nestedIntegerString" -->
```csharp
using Speakeasy.OpenAPI;

var sdk = new SDK();

var res = await sdk.GetNestedIntegerStringAsync();

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `options`                                                                                                                                                                                                                        | `GetNestedIntegerStringOptions`                                                                                                                                                                                                  | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[GetNestedIntegerStringResponse](../..//GetNestedIntegerStringResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## RenderAsset

Render a media asset from a text prompt.

### Example Usage

<!-- UsageSnippet language="csharp" operationID="renderAsset" method="post" path="/assets/render" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

var res = await sdk.RenderAssetAsync(body: new RenderAssetRequest() {
    Prompt = "<value>",
});

// Handle event stream response
if (res.AssetStream != null)
{
    await foreach (AssetStream eventData in res.AssetStream)
    {
        // handle eventData
    }
}
// Handle JSON response
else if (res.AssetResult != null)
{
    // handle JSON response
    var jsonResponse = res.AssetResult;
}
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `body`                                                                                                                                                                                                                           | [RenderAssetRequest](../../RenderAssetRequest.md)                                                                                                                                                                                | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `options`                                                                                                                                                                                                                        | `RenderAssetOptions`                                                                                                                                                                                                             | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `options.AcceptHeaderOverride`                                                                                                                                                                                                   | *RenderAssetAcceptEnum?*                                                                                                                                                                                                         | :heavy_minus_sign:                                                                                                                                                                                                               | The response content type to request. It is sent as the only Accept header value, in place of the default list of every response content type of the operation.                                                                  |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[RenderAssetResponse](../..//RenderAssetResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## GetAsset

Get the current result of an asset job.

### Example Usage

<!-- UsageSnippet language="csharp" operationID="getAsset" method="get" path="/assets/{id}" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

var res = await sdk.GetAssetAsync(
    id: "<id>",
    options: new() {
        Stream = true,
    }
);

// Handle event stream response
if (res.AssetStatusStream != null)
{
    await foreach (AssetStatusStream eventData in res.AssetStatusStream)
    {
        // handle eventData
    }
}
// Handle JSON response
else if (res.AssetResult != null)
{
    // handle JSON response
    var jsonResponse = res.AssetResult;
}
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                                                                                                                                                                                                                             | *string*                                                                                                                                                                                                                         | :heavy_check_mark:                                                                                                                                                                                                               | N/A                                                                                                                                                                                                                              |
| `options`                                                                                                                                                                                                                        | `GetAssetOptions`                                                                                                                                                                                                                | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Stream`                                                                                                                                                                                                                 | *bool?*                                                                                                                                                                                                                          | :heavy_minus_sign:                                                                                                                                                                                                               | Unset or null: the default `true` is sent.                                                                                                                                                                                       |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `options.AcceptHeaderOverride`                                                                                                                                                                                                   | *GetAssetAcceptEnum?*                                                                                                                                                                                                            | :heavy_minus_sign:                                                                                                                                                                                                               | The response content type to request. It is sent as the only Accept header value, in place of the default list of every response content type of the operation.                                                                  |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[GetAssetResponse](../..//GetAssetResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## GetPositionalDefault

Check that a default-backed path parameter can be supplied as an argument or omitted.

### Example Usage

<!-- UsageSnippet language="csharp" operationID="getPositionalDefault" method="get" path="/positionalDefault/{id}" -->
```csharp
using Speakeasy.OpenAPI;
using Speakeasy.OpenAPI.Models;

var sdk = new SDK();

var res = await sdk.GetPositionalDefaultAsync(options: new() {
    Id = "default-id",
});

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `options`                                                                                                                                                                                                                        | `GetPositionalDefaultOptions`                                                                                                                                                                                                    | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Id`                                                                                                                                                                                                                     | *string?*                                                                                                                                                                                                                        | :heavy_minus_sign:                                                                                                                                                                                                               | Unset or null: the default `default-id` is sent.                                                                                                                                                                                 |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[GetPositionalDefaultResponse](../..//GetPositionalDefaultResponse.md)**

### Errors

| Error Type   | Status Code  | Content Type |
| ------------ | ------------ | ------------ |
| SDKException | 4XX, 5XX     | \*/\*        |

## GetErrorOnlyExample

This endpoint tests that when an operation has a named example only on
an error response (not on the success response), we still generate
a default example for the success response.

### Example Usage

<!-- UsageSnippet language="csharp" operationID="getErrorOnlyExample" method="get" path="/errorOnlyExample" -->
```csharp
using Speakeasy.OpenAPI;

var sdk = new SDK();

var res = await sdk.GetErrorOnlyExampleAsync();

// handle response
```

### Parameters

| Parameter                                                                                                                                                                                                                        | Type                                                                                                                                                                                                                             | Required                                                                                                                                                                                                                         | Description                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `options`                                                                                                                                                                                                                        | `GetErrorOnlyExampleOptions`                                                                                                                                                                                                     | :heavy_minus_sign:                                                                                                                                                                                                               | Optional parameters.                                                                                                                                                                                                             |
| `options.Timeout`                                                                                                                                                                                                                | *TimeSpan?*                                                                                                                                                                                                                      | :heavy_minus_sign:                                                                                                                                                                                                               | The deadline of each attempt, covering the request and the reading of its response (the whole stream for server-sent events). Null uses the SDK timeout, then the API's default; Timeout.InfiniteTimeSpan disables the deadline. |
| `cancellationToken`                                                                                                                                                                                                              | *CancellationToken*                                                                                                                                                                                                              | :heavy_minus_sign:                                                                                                                                                                                                               | An optional cancellation token to signal when the operation should be aborted.                                                                                                                                                   |

### Response

**[GetErrorOnlyExampleResponse](../..//GetErrorOnlyExampleResponse.md)**

### Errors

| Error Type       | Status Code      | Content Type     |
| ---------------- | ---------------- | ---------------- |
| ErrorsError      | 404              | application/json |
| SDKException     | 4XX, 5XX         | \*/\*            |
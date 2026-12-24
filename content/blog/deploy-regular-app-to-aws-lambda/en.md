---
title: "An easy way to deploy a regular application to AWS Lambda"
description: "This article explains an easy way to deploy applications to AWS Lambda. Using aws-lambda-web-adapter, you can deploy server‑capable applications with minimal changes. We include a FastAPI example and touch on handling non‑HTTP events, with deployment steps and architecture diagrams."
publishedAt: 2025-08-06
updatedAt: 2025-08-29
cover: ./image/common/cover.webp
---

Greetings, everyone.

In this article, we'll introduce an easy way to deploy applications built with frameworks that have built-in server functionality to AWS Lambda!

## What We'll Use

The star of the show is [aws-lambda-web-adapter](https://github.com/awslabs/aws-lambda-web-adapter)!

**AWS Lambda Web Adapter** runs as an internal [extension](https://docs.aws.amazon.com/lambda/latest/dg/lambda-extensions.html) on AWS Lambda and has reverse proxy functionality that converts AWS Lambda responses into HTTP requests.

- **HTTP application you want to deploy** → Simply place it at the AWS Lambda entry point
- **AWS Lambda Web Adapter** → Receives events + forwards HTTP requests

Also, to support various languages and runtimes, we'll use an example of creating a Lambda function with an OCI container image.

> Even with ZIP archive deployment, extensions can be placed as Lambda layers.

> Unless you're using statically linked executable binaries (mainly Golang, Rust), packaging the application code, dependent libraries, and runtime in a ZIP often exceeds the ZIP size limit in many cases.

![Lambda Web Adapter forwarding a Function URL event to the Python application over HTTP](./image/common/web-adapter.webp "アーキテクチャ図")

## Preparing the Web Application

In this example, we'll write the application using FastAPI + uvicorn.

> For ASGI applications, there are also deployment methods with lower overhead.

### Setup

We'll use uv for virtual environment management. Let's add the necessary packages.

```bash
uv init
uv add fastapi uvicorn
```

### Application Code

The main application code will be very simple.

- `GET /` → Returns a fixed value
- `POST /events` → Returns the received Event JSON as-is.

```python
from fastapi import FastAPI

app = FastAPI()


@app.get("/")
def greet():
    return {"message": "Hello, World!"}


@app.post("/events")
def read_event(event: dict):
    return event
```

Also, to enable module recognition, create `src/__init__.py` as an empty file.

### About Non-HTTP Request Events

AWS Lambda Web Adapter can also receive **non-HTTP Lambda events**, and by default, these events are forwarded to `POST /events`. Using this, you can easily convert **batch servers** to Lambda as well.

- HTTP requests (API Gateway, Function URLs, etc.) → Same method and path
- Non-HTTP requests (SQS, SNS, custom events, etc.) → Request to POST `/events`

Note that the event request path can be changed via [configuration (environment variables)](https://github.com/awslabs/aws-lambda-web-adapter?tab=readme-ov-file#configurations).

## Deploying to AWS Lambda

### Creating the Image

Let's create an image for deploying to AWS Lambda. In line 2, we're adding AWS Lambda Web Adapter as an extension.

Also, the entry point doesn't need to be the AWS Lambda RIC entry point but can be the main web application, which is very intuitive.

```dockerfile
FROM ghcr.io/astral-sh/uv:python3.12-alpine
COPY --from=public.ecr.aws/awsguru/aws-lambda-adapter:0.9.1 /lambda-adapter /opt/extensions/lambda-adapter
ENV AWS_LWA_PORT=8000
WORKDIR /var/task
ENV PYTHONPATH=/var/task
COPY ./src ./src
COPY ./pyproject.toml ./uv.lock ./
RUN uv sync
ENV UV_CACHE_DIR=/tmp/uv

CMD ["uv", "run", "uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

Tag the created image and push it to ECR.

### Deploying and Testing on AWS Lambda

No special steps are required; it's already in a state where it can be deployed to AWS Lambda.

Let's verify by sending a GET / request from an API Gateway Http API event.

![Successful Lambda test with an API Gateway HTTP API event](./image/common/api-gateway-response.webp)

Let's also check with Function URLs.

![Hello, World! JSON response from the Function URL](./image/common/function-url-response.webp)

Let's also send a non-HTTP event. This event is working correctly because we configured it to echo on `POST /events`!

![The non-HTTP test event echoed back by the application](./image/common/event-response.webp)

## Summary

Using AWS Lambda Web Adapter, we were able to deploy to AWS Lambda without changing the application code!

However, for frameworks that take time to start up, such as Spring, considerations such as configuring Provisioned concurrency are necessary.

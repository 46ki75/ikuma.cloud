---
title: "Open WebUI で Amazon Bedrock のモデルを使用する方法"
description: "Amazon BedrockのモデルをOpen WebUIで利用する方法を詳しく解説します。Open WebUIは、ユーザーインターフェースを提供するLLMチャットアプリケーションで、Amazon Bedrockを使用することでコードなしでAPIを利用できます。この記事では、必要な設定やdocker-composeを使った起動手順を紹介し、さまざまなモデルを簡単に呼び出す方法を説明します。"
publishedAt: 2025-08-27
updatedAt: 2025-08-27
cover: ./image/common/cover.webp
---

皆様、ごきげんよう。

今回は、大人気のチャットアプリケーション [Open WebUI](https://openwebui.com/) のモデルとして Amazon Bedrock を使用しようという内容です。

## Open WebUI とは？

Open WebUI は、LLM チャットアプリケーションのユーザーインターフェースを提供する包括的なアプリケーションであり、執筆時点で GitHub Stars を 100k 以上獲得している稀有なプロジェクトです。

![Amazon Nova Pro を選択した Open WebUI のチャット画面](./image/common/open-webui.webp "アプリケーション開発なしで GUI 付きのチャットアプリケーションがすぐに使用できる")

## アーキテクチャ

Open WebUI は、[OpenAI 互換の API エンドポイントのモデルプロバイダー](https://docs.openwebui.com/getting-started/quick-start/starting-with-openai-compatible)をサポートしています。今回は、この機能を利用して Open WebUI 上から Amazon Bedrock を呼び出したいと思います。

### LiteLLM の使用

[LiteLLM](https://www.litellm.ai/) には多くの機能がありますが、その中でも大きな機能として様々なモデルプロバイダーの API を **OpenAI 互換の API に変換する**機能があります。

この機能を使用すれば、コーディングをせずに Amazon Bedrock の API を OpenAI 互換の API に変換することが可能となります。

> モデルプロバイダーの API には MCP のような統一的なインターフェース定義はありませんが、OpenAI が先駆者ということで慣例的に OpenAI の OpenAPI 定義をサポートするプロジェクトが多いです。

### Open WebUI の使用

Open WebUI は、セッション管理やデータベース管理、ベクターストアなどを外部に持つことができますが、単一インスタンスでも実行可能です。詳細は[ドキュメント](https://docs.openwebui.com/getting-started/env-configuration)を参照してください。

今回は最小例として単一インスタンスでの実行とします。

### Open WebUI と LiteLLM の接続

Open WebUI は、OpenAI 互換の API エンドポイントであれば、URL を指定するのみですぐにモデル呼び出しを開始できます。

## 準備

### モデルアクセスの確認

使用したいモデルがアクセスできるようになっているか確認します。東京リージョンであれば、[こちらのリンク](https://ap-northeast-1.console.aws.amazon.com/bedrock/home?region=ap-northeast-1#/modelaccess)から確認できます。

![AWS コンソールに表示された Amazon Bedrock の各モデルのアクセス状況](./image/common/model-access.webp "モデルアクセスの確認")

## docker-compose での起動

設定の簡略化のため、docker-compose を使用します。Docker のデーモンが起動していることと、docker-compose がインストールされていることを確認してください。

### LiteLLM の設定ファイルの作成

LiteLLM の設定ファイルを作成します。こちらで使用するモデルを指定できます。詳細は[ドキュメント](https://docs.litellm.ai/docs/proxy/configs)をご覧ください。

以下は一例ですが、東京リージョンのリージョンエンドポイントのモデル ID を指定しています。

`litellm-config.yaml`

```yaml
model_list:
  - model_name: Amazon Nova Pro
    litellm_params:
      model: bedrock/apac.amazon.nova-pro-v1:0

  - model_name: Amazon Nova Lite
    litellm_params:
      model: bedrock/apac.amazon.nova-lite-v1:0

  - model_name: Amazon Nova Micro
    litellm_params:
      model: bedrock/apac.amazon.nova-micro-v1:0

  - model_name: Anthropic Claude 3.5 Sonnet
    litellm_params:
      model: bedrock/apac.anthropic.claude-3-5-sonnet-20240620-v1:0

  - model_name: Anthropic Claude 3.5 Sonnet v2
    litellm_params:
      model: bedrock/apac.anthropic.claude-3-5-sonnet-20241022-v2:0

  - model_name: Anthropic Claude 3.7 Sonnet
    litellm_params:
      model: bedrock/apac.anthropic.claude-3-7-sonnet-20250219-v1:0

  - model_name: Anthropic Claude Sonnet 4
    litellm_params:
      model: bedrock/apac.anthropic.claude-sonnet-4-20250514-v1:0
```

### docker-compose の設定

LiteLLM 内で Amazon Bedrock の API 呼び出しをするため、何らかの形で認証情報を LiteLLM のコンテナに渡します。今回は、SSO プロファイルに設定して渡すこととしています。

`docker-compose.yml`

```yaml
# docker-compose.yml
version: "3.9"
services:
  open-webui:
    image: ghcr.io/open-webui/open-webui:main
    container_name: open-webui
    ports:
      - "8080:8080"
    environment:
      WEBUI_AUTH: "False" # シングルユーザーモードで稼働
      OPENAI_API_BASE_URL: "http://litellm:4000" # モデルプロバイダーの API ルートを指定 (GUIから変更可能)
    volumes:
      - open-webui:/app/backend/data

  litellm:
    image: ghcr.io/berriai/litellm:main-latest
    container_name: litellm
    ports:
      - "4000:4000"
    environment:
	    # 今回は SSO プロファイルを使用します
      AWS_PROFILE: examples
      AWS_REGION: ap-northeast-1
    volumes:
      - ./litellm-config.yaml:/app/litellm-config.yaml:ro
      - ~/.aws:/root/.aws:rw
    command: ["--config", "/app/litellm-config.yaml"]

volumes:
  open-webui:
```

### 起動

以下のコマンドで起動します:

```bash
docker-compose up -d
```

起動にはしばらく時間がかかります。何度か [http://localhost:8080](http://localhost:8080/) にアクセスして状況を確認してください。

起動して GUI にアクセスできたら、左上からモデル一覧が表示されていることを確認してください。

![Open WebUI で選択できる Amazon Nova と Anthropic Claude のモデル一覧](./image/common/model-list.webp "モデル一覧を確認")

試しに何か語り掛けてみましょうか。回答が返ってくるかどうか確認します。

![Open WebUI で挨拶に応答する Amazon Nova Pro](./image/common/chat-response.webp "AI に挨拶するとモデルごとに性格が違っておもしろい")

以下のコマンドで終了します:

```bash
docker-compose down
```

---
title: "Amazon SES から S3 にメール受信する方法"
description: "Amazon SESを使用して、簡単にメールを受信し、S3に保存する方法を解説します。設定手順はシンプルで、ドメインのIdentityを作成し、S3バケットを用意し、受信ルールを設定することが含まれます。また、DNSにMXレコードを追加することで、受信が可能になります。この記事では、各ステップを詳しく説明し、実際にメール受信が成功することを確認する方法も紹介しています。"
publishedAt: 2025-08-09
updatedAt: 2025-08-09
cover: ./image/common/cover.webp
---

Amazon SES はメール送信に使用されることが多いサービスですが、メール受信も簡単にできてしまいます。

## 設定手順

設定の手順は実は非常に簡単で、以下の通りです。

- 受信ドメインの Identity を作成し認証する
- S3 バケットを作成する
- 受信ルールを作成する
- 受信ドメインの DNS に MX レコードを作成する

### ドメイン Identity の作成

コンソール画面から、ドメインの Identity を作成します。コンソールの指示に従えば簡単にドメインの認証を行えます。

![Amazon SES で検証済みのドメイン ID と DKIM の状態](./image/common/domain-identity.webp)

### S3 バケットの作成

SES で受け取ったメールを保存する先の S3 バケットを作成します。バケットポリシーや IAM ポリシーに必要な権限は、`s3:PutObject` のみです。

### 受信ルールの作成

まず最初に、**受信ルールセット**を作成し、受信ルールセットの中に受信ルールを作成します。これによって、複数ルールをまとめて管理することができます。

こちらも、コンソールの「Email Receiving」から作成すれば、画面の指示で簡単に作成できます。

途中で受信条件を指定することができる画面があります。こちらもコンソールに受信条件の書き方が付属していますので、そちらを参考に書くことができます。

![SES 受信ルールの受信者条件の設定画面](./image/common/recipient-conditions.webp)

次の画面でメール受信時のアクションを選択できます。S3 に保存、Lambda 関数を呼び出す、SNS にメッセージを発行するなどの操作が可能で、複数の操作も追加可能です。

今回は S3 バケットに保存します。必要な権限は `s3:putObject` です。

![受信メールを S3 バケットに配信するアクションの設定](./image/common/s3-action.webp)

> 受信ルールセット・受信ルールはデフォルトで無効になっていることがあるため、有効 (`Active` / `Enabled`) になっていることを確認してください。

![有効な受信ルールセットと有効化された受信ルール](./image/common/active-rules.webp)

### MX レコードを追加する

この部分が一番重要で、コンソールの指示だけではわからない部分です。

受信するドメインの DNS レコードに以下のレコードを追加します(`region` は SES をセットアップしたリージョン)。

`DNS`

```text
10 inbound-smtp.<region>.amazonaws.com
```

例えば東京リージョン (`ap-northeast-1`) であれば:

`DNS`

```text
10 inbound-smtp.ap-northeast-1.amazonaws.com
```

例えば東京(`ap-northeast-1`) → 大阪(`ap-northeast-3`) というフェイルオーバーをするのであれば:

`DNS`

```text
10 inbound-smtp.ap-northeast-1.amazonaws.com
20 inbound-smtp.ap-northeast-3.amazonaws.com
```

[Amazon SES: メール受信用の MX レコードの公開](https://docs.aws.amazon.com/ses/latest/dg/receiving-email-mx-record.html)

## メール受信確認

普段使用しているメールクライアントから、今回設定したドメインあてにメールを送信し、S3 バケットに保存されていることを確認します。

![S3 バケットにオブジェクトとして保存された受信メール](./image/common/received-messages.webp)

ここまでできれば後は煮るなり焼くなり自由に自動化ができますね！

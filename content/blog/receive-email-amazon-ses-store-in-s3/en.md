---
title: "How to receive email with Amazon SES and store it in S3"
description: "This guide shows how to receive email with Amazon SES and store it in S3. The setup is simple: create a domain identity, prepare an S3 bucket, configure a receipt rule, and add an MX record in DNS. We also cover how to verify that messages are received successfully."
publishedAt: 2025-08-09
updatedAt: 2025-08-09
cover: ./image/common/cover.webp
---

Amazon SES is a service often used for sending email, but it can also easily receive email.

## Setup Steps

The setup process is actually very simple, as follows:

- Create and verify a domain identity for the receiving domain
- Create an S3 bucket
- Create a receipt rule
- Create an MX record in the DNS of the receiving domain

### Creating a Domain Identity

From the console, create a domain identity. You can easily authenticate the domain by following the console instructions.

![Verified domain identity and DKIM status in Amazon SES](./image/common/domain-identity.webp)

### Creating an S3 Bucket

Create an S3 bucket to store emails received by SES. The only permission required for the bucket policy or IAM policy is `s3:PutObject`.

### Creating a Receipt Rule

First, create a **receipt rule set**, and then create a receipt rule within that rule set. This allows you to manage multiple rules together.

You can also create this from the "Email Receiving" section in the console, where on-screen instructions make it easy to set up.

There's a screen where you can specify receipt conditions. The console includes guidance on how to write receipt conditions, which you can refer to.

![Recipient conditions for an SES receipt rule](./image/common/recipient-conditions.webp)

On the next screen, you can select actions to take when email is received. You can save to S3, invoke a Lambda function, publish a message to SNS, and more, and you can add multiple actions.

In this case, we'll save to an S3 bucket. The required permission is `s3:putObject`.

![Receipt rule action that delivers incoming messages to an S3 bucket](./image/common/s3-action.webp)

> Receipt rule sets and receipt rules may be disabled by default, so please verify they are enabled (`Active` / `Enabled`).

![Active receipt rule set with an enabled receipt rule](./image/common/active-rules.webp)

### Adding an MX Record

This part is the most important and isn't fully clear from just the console instructions.

Add the following record to the DNS records of the receiving domain (`region` is the region where you set up SES).

```text
10 inbound-smtp.&lt;region&gt;.amazonaws.com
```

For example, if using the Tokyo region (`ap-northeast-1`):

```text
10 inbound-smtp.ap-northeast-1.amazonaws.com
```

For example, if setting up failover from Tokyo (`ap-northeast-1`) → Osaka (`ap-northeast-3`):

```text
10 inbound-smtp.ap-northeast-1.amazonaws.com
20 inbound-smtp.ap-northeast-3.amazonaws.com
```

[Amazon SES: Publishing an MX record for email receiving](https://docs.aws.amazon.com/ses/latest/dg/receiving-email-mx-record.html)

## Verifying Email Reception

Send an email to the domain you just configured from your regular email client, and verify that it's saved in the S3 bucket.

![Received email messages stored as objects in the S3 bucket](./image/common/received-messages.webp)

Once you've gotten this far, you're free to automate it however you like!

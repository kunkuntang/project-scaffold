# 用户服务与 Prisma

要求 Node.js 22.22+（`nvm use`）、Yarn 1.22 和 MySQL 8。Prisma 7 使用官方 MySQL/MariaDB adapter。

## 本地启动

```bash
nvm use
yarn install
yarn prisma:generate
yarn prisma:migrate:dev
yarn start:dev
```

默认连接 `mysql://root:123456@localhost:3306/project_scaffold`，HTTP 端口 `3000`。
首次启动前确保数据库存在；本次配置已在此本机库应用初始迁移。
修改表结构用 `yarn prisma:migrate:dev --name <名称>`，已有迁移部署用 `yarn prisma migrate deploy`，避免在测试/线上执行开发迁移。

## 环境配置

| 环境 | 文件               | 数据库                  | 启动/迁移                                      |
| ---- | ------------------ | ----------------------- | ---------------------------------------------- |
| 本地 | `.env.development` | `project_scaffold`      | `yarn start:dev` / `yarn prisma:migrate:dev`   |
| 测试 | `.env.test`        | `project_scaffold_test` | `yarn start:test` / `yarn prisma:migrate:test` |
| 线上 | `.env.production`  | 填写真实地址和账号      | `yarn start:prod` / `yarn prisma:migrate:prod` |

加载优先级：系统环境变量 > `.env.<环境>.local` > `.env.<环境>` > `.env`（保留 Observe 公共配置）。未设置 `NODE_ENV` 时使用 development。
本地覆盖文件已被 Git 忽略。测试默认也连接本机 MySQL，但使用独立库；真正的测试服务器地址写入 `.env.test.local` 或系统环境变量。
线上地址和密码尚未提供，`.env.production` 为占位配置，必须用 `.env.production.local` 或部署系统填写 `DATABASE_URL`、至少 32 字符的随机 `JWT_SECRET`。
数据库用户名/密码含特殊字符时须在 URL 中百分号编码。部署前运行 `yarn build`；产物入口为 `dist/main.js`。

## OpenAPI 文档

开发环境启动后，访问 [Swagger UI](http://localhost:3000/docs) 查看并试调接口，或下载 [OpenAPI JSON](http://localhost:3000/docs/openapi.json)。

调用受保护接口时，先执行 `POST /auth/login`，再点击 Swagger UI 的 **Authorize** 并粘贴返回的 `accessToken`。管理员接口仍需使用管理员账号的令牌。

测试和生产环境默认关闭文档。设置 `SWAGGER_ENABLED=true` 可开启，设置 `SWAGGER_ENABLED=false` 可在开发环境关闭。

## HTTP 接口

| 方法   | 路径                        | 请求 / 用途                                                             | 权限   |
| ------ | --------------------------- | ----------------------------------------------------------------------- | ------ |
| POST   | `/auth/register`            | `{ email?, phone?, password, name?, gender?, age?, verificationCode? }` | 公开   |
| POST   | `/auth/login`               | `{ account, password }`；account 为手机号或邮箱                         | 公开   |
| POST   | `/auth/forgot-password`     | `{ account }`；申请重置凭据                                             | 公开   |
| POST   | `/auth/reset-password`      | `{ token, password }`；设置新密码                                       | 公开   |
| GET    | `/users/me`                 | 当前用户                                                                | 登录   |
| POST   | `/users`                    | 同注册请求，创建用户                                                    | 管理员 |
| GET    | `/users?page=1&pageSize=20` | 分页查询，每页最多 100                                                  | 管理员 |
| GET    | `/users/:id`                | 用户详情                                                                | 管理员 |
| PATCH  | `/users/:id`                | `{ name?, gender?, age?, phone?, email?, status? }`                     | 管理员 |
| DELETE | `/users/:id`                | 删除用户及其重置凭据                                                    | 管理员 |

注册至少填写邮箱或手机号之一；两者分别有唯一索引，邮箱自动去空格并转小写。
手机号接受 7～15 位数字，可带国际区号前缀 `+`，请统一采用同一种格式。密码长度 8～128，使用随机盐和 scrypt 哈希，接口不会返回密码哈希。
性别：`UNKNOWN` / `MALE` / `FEMALE` / `OTHER`；年龄：0～150；状态：`ACTIVE` / `DISABLED`。
未知请求字段会被拒绝，不能通过公开注册传入管理员权限或账号状态。
验证码校验按需求保留为空：`src/auth/verification.service.ts`。

```bash
curl -X POST http://localhost:3000/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","password":"Password123!","name":"张三"}'

curl -X POST http://localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"account":"user@example.com","password":"Password123!"}'
```

登录返回 `accessToken`，后续请求使用 `Authorization: Bearer <accessToken>`，有效期 2 小时。
默认注册角色为 `USER`。首个管理员需由数据库维护者将指定账号设置为 `ADMIN`，例如：

```sql
UPDATE users SET role = 'ADMIN', tokenVersion = tokenVersion + 1
WHERE email = 'your-admin@example.com';
```

密码重置、修改联系方式或账号状态会让已有 JWT 失效；删除/禁用用户后无法继续使用旧 JWT。

## 登录失败与密码找回

连续 5 次密码错误返回 401，第 6 次（“超过 5 次”）返回 429，锁定 3 小时，期间即使密码正确也禁止登录。
计数与锁定保存在数据库，使用事务和行锁保证并发请求不丢计数；多实例和重启后仍有效。
成功登录清零；锁定到期后重新计数。密码找回不会提前解除已有锁定。

密码找回凭据为随机 32 字节令牌，数据库仅存 SHA-256 摘要，15 分钟有效，一次性使用；每个账号 60 秒内只发送一次。
`forgot-password` 对不存在的账号返回相同成功文案，不会通过 HTTP 返回重置令牌。
开发环境在 `.temp/password-reset-outbox/*.json` 中查看发送内容，再调用重置接口。
邮件/短信发送接入点为 `src/auth/password-reset-delivery.service.ts`；测试通过注入模拟发送器验证流程。
测试/线上配置 `PASSWORD_RESET_DELIVERY_URL`（可信的 HTTPS 内部发送服务地址）和 `PASSWORD_RESET_DELIVERY_TOKEN`（认证密钥）后启用真实发送。
本服务向该地址 POST `{ account, token, expiresIn: 900 }`，并附带 `Authorization: Bearer <服务密钥>`；发送服务负责调用邮件/短信供应商，2xx 表示发送成功。
请求超时为 5 秒，禁止重定向。未配置发送服务时测试/线上返回 503，发送失败时删除本次重置凭据以便重试。

## 验证

```bash
yarn test
yarn lint
# 独立测试库必须先创建、迁移；测试只删除自己创建的用户。
yarn prisma:migrate:test
yarn test:e2e
```

端到端测试连接真实 MySQL，覆盖注册校验、唯一约束、手机号/邮箱登录、权限、并发失败计数、第 6 次锁定、锁定到期、重置令牌过期和并发单次消费、旧 JWT 失效、管理员 CRUD。

---

<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ yarn install
```

## Compile and run the project

```bash
# development
$ yarn run start

# watch mode
$ yarn run start:dev

# production mode
$ yarn run start:prod
```

## Run tests

```bash
# unit tests
$ yarn run test

# e2e tests
$ yarn run test:e2e

# test coverage
$ yarn run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ yarn install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

This project is already instrumented. To connect it, run this and approve the code it prints at [observe.nestjs.com/link](https://observe.nestjs.com/link) - signing up for free if you have no account:

```bash
$ npx @nestjs/observe link
```

It writes the app key and secret into `.env` and makes every `nest start` script (`start`, `start:dev`, `start:debug`) load it. In production, set `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment instead.

Or do it by hand: create an application and an API key at [observe.nestjs.com](https://observe.nestjs.com), and set the pair as `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment the app runs in.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).

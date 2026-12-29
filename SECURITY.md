# SirenGuesser 安全审查

本次审查覆盖仓库中的 PHP 解析器、生成的白名单、发布目录和本地测试。没有对生产站点做压力测试、探测或配置变更。以下行为描述仓库版本，线上生效需要另行更新。PHP 的职责仅限解析公开歌曲，无法验证玩家成绩。

## 结论与优先级

| 优先级 | 检查结果 | 处理和边界 |
| --- | --- | --- |
| 高 | 接口公开，每次缓存未命中都会消耗 PHP 工作进程和上游请求额度 | Web 入口按来源地址和站点总量限流。APCu 可用时还会合并同曲目的回源请求，并限制共享缓存内的回源次数。未启用 APCu 时必须依靠入口限流 |
| 中 | 原先的跳转规则接受任意一级 hycdn.cn 子域及任意路径 | 仅允许 HTTPS、精确主机 res01.hycdn.cn、限定格式的 siren/audio 路径与 mp3 或 wav 文件。缓存命中也检查，不能带端口、凭据、查询或片段。上游更换格式时拒绝跳转，需人工核对后再更新 |
| 中 | 原先未检查 cURL 选项设置是否成功 | 配置失败立即停止。只向固定 HTTPS 主机请求曲目详情，启用 TLS 校验，禁止上游重定向，连接限时 3 秒、总计 7 秒，响应体上限 64 KiB。校验 HTTP 状态、JSON 类型、业务状态和返回的曲目 ID |
| 中 | 原先依赖 PHP 解析后的参数，不能区分重复和附加字段 | 仅接受 GET、HEAD，原始查询须为 `cid=` 加六位 ASCII 数字。严格匹配生成的字符串白名单，保留前导零。请求者不能指定目标网址、文件名或上游请求头 |
| 低 | 运行异常可能暴露调试信息，直接访问白名单缺少明确拒绝 | 外部错误仅返回固定错误码。解析器设置禁止缓存，白名单直接访问返回 404。PHP 配置也应关闭错误显示，覆盖脚本启动前的错误 |

这是对代码和配置边界的审查，没有证据表明线上曾发生入侵。可信上游仍能决定返回哪段录音。接口公开提供临时播放地址，浏览器可以看到该地址。不得在响应中加入密钥，也不要记录 Location 值、音频签名或完整上游响应。

## 服务端检查清单

- 仅将 [song.php](php/song.php) 和 [ids.php](php/ids.php) 放到已配置 PHP 执行的接口目录。关闭目录列表，检查 PHP-FPM 运行账户对这两个文件及父目录均无写权限。禁止对外提供备份、日志、环境文件、Git 元数据或 PHP 源码。
- 配置 `display_errors=Off`、`display_startup_errors=Off`、`log_errors=On`，日志保存在非公开目录。使用受维护的 PHP 版本和系统 CA 信任库，不能关闭对证书或主机名的校验。限制出站访问时，允许解析器访问 `monster-siren.hypergryph.com:443`。音频 CDN 由浏览器直接访问。
- 接口不使用会话或 Cookie 鉴权。跨域音频标签需要加载 302，不需要开放带凭据的跨域请求。CORS、Referer 和浏览器端配置不能用来限制第三方调用。
- 在反向代理处限制请求频率、并发数和请求体大小。代理链须先配置可信的客户端地址来源，不要直接相信客户端传来的转发头。使用独立的 PHP 工作池或确保共享 APCu 的应用彼此可信。
- 开启 APCu 后，成功地址最多缓存 90 秒。一个共享缓存每个固定 10 秒窗口最多放行 60 次未命中，同一曲目有 9 秒回源保护。计数会受缓存清理和实例数量影响，不能代替入口限流。没有 APCu 时保持基本播放功能，不会写入磁盘缓存。

### Nginx 示例

以下是初始参考值，需根据真实并发、移动网络和共享出口调整。先在测试环境验证。前两行放在 `http` 块内，其余指令合并到**已经交给 PHP-FPM 执行的接口规则**中。不要新建一个缺少 PHP 处理器的静态 location。修改后先检查配置语法和生效范围。

~~~nginx
# http
limit_req_zone $binary_remote_addr zone=siren_client:10m rate=2r/s;
limit_req_zone $server_name zone=siren_total:1m rate=6r/s;

# Existing PHP handler for /SirenGuesser/song.php
limit_req zone=siren_client burst=8 nodelay;
limit_req zone=siren_total burst=24 nodelay;
limit_req_status 429;
client_max_body_size 1k;
~~~

参考 [Nginx 请求频率限制](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html)、[PHP cURL 选项设置](https://www.php.net/manual/en/function.curl-setopt-array.php)、[APCu 原子添加](https://www.php.net/manual/en/function.apcu-add.php) 和 [APCu 计数器](https://www.php.net/manual/en/function.apcu-inc.php)。

## 更新与验证

1. 先在本机运行 `php tests/test_security.php`，再运行 `python tests/test_resolver.py`。前者模拟缓存和上游，后者需要本机 PHP CLI、cURL 和互联网。不要对生产主机施压。
2. 备份旧文件到站点目录外，优先同时切换两份 PHP 文件。分步升级时先换 `song.php`，再换 `ids.php`。新白名单要求新入口先定义加载标记。回滚到旧版时按相反顺序替换，避免所有合法请求被拒绝。
3. 确认合法曲目返回无正文的 302，目标为允许的 CDN。错误格式为 400，曲目未知为 404，方法不支持为 405，超过配额为 429，上游异常为 502，配置或缓存暂时不可用为 503。白名单不应返回内容。
4. 发布静态站时只公开 `docs/`。如需临时停止调用解析服务，在 `docs/config.js` 中将 `window.SIREN_RESOLVER` 设为 `""`，只使用 PRTS 试听。

发现问题时，请通过维护者的私下渠道提供时间、曲目 ID、状态码和脱敏后的复现信息。不要在公开 issue 中粘贴临时播放链接、内部主机信息、令牌或密钥。

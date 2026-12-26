# 在线相册管理

从[相册管理](https://teng78.github.io/manage/#album)输入密码登录。日常上传、编辑、移动和删除照片都在浏览器内完成，不需要安装工具。管理手记和个人文字仍使用原有的站主管理器。

## 发布和权限

- GitHub Pages 继续发布 `main` 的 `docs/`。验证服务独立部署在 Netlify 项目 `teng78-album`，仅接受博客来源的跨域请求。访问权限由服务端根据密码及会话验证。
- 函数用 scrypt 从密码派生密钥，用 AES-256-GCM 解密专用 SSH 部署密钥。生产环境变量 `ALBUM_LOCK` 仅保存加密后的数据。请勿把变量值、密码、私钥或令牌写入仓库。
- GitHub 部署密钥有本仓库的写入权限。服务端只接受相册操作，复用 [store.js](../docs/manage/store.js) 校验，写入范围限制在 `docs/library.json` 与 `docs/media/*.webp`。只向 `main` 提交，并在更新时核对版本。有人先提交时，先重新载入并检查再发布。
- 登录有效期一小时。网页只在内存中保留本次会话凭证，点击退出会撤销会话。连续输错密码会触发十分钟的登录限制。
- 超过 3 MiB 的请求按字节分段，分段和临时会话数据加密保存在 Netlify Blobs。合并后删除分段，退出时清理会话，中断后遗留的过期数据在下次登录时清理。每批最多 30 张、处理后合计最多 32 MiB。

## 更新服务

只修改网页外观时，正常推送 GitHub Pages 即可。更改函数、服务依赖或共用的 `docs/manage/store.js` 时，需要另外部署服务。下列命令使用已登录站主账号的 Netlify CLI，在项目根目录打开 PowerShell 后运行。

```powershell
Set-Location album-service
npm.cmd ci --omit=optional --ignore-scripts
npm.cmd test
npx.cmd --yes netlify-cli@27.33.0 deploy --site teng78-album --dir "$PWD/public" --functions "$PWD/netlify/functions" --no-build --prod
```

测试使用内存存储和临时 Git 仓库。上线后从正式管理页登录，检查相册是否为最新版本，再退出。不要用真实内容测试删除。

## 更换密码或停用

需要更换密码时，在已登录 GitHub CLI 和 Netlify CLI 的本机进入 `album-service`，完成上述依赖安装后运行以下命令。按隐藏提示输入新密码，建议使用密码管理器生成的独立长密码。

```powershell
npx.cmd --yes --package=netlify-cli@27.33.0 -- node provision.mjs
```

该命令生成新的部署密钥，更新生产环境密文并登记公钥。记下新密钥编号，重新运行上面的部署命令，验证新密码可登录后，在 [GitHub 部署密钥页面](https://github.com/teng78/teng78.github.io/settings/keys) 撤销旧的 `L album publisher` 密钥。旧密钥失效后，即使回到旧部署也无法用旧密码发布。

若密码泄露或要停用在线管理，立即在上述页面撤销对应部署密钥。撤销后仍可用本机 `Manage.cmd` 管理。

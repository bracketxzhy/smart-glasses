# SQLite 与头像自动登记

下列路径相对于源码的 `host/` 或离线包的 `smart-glasses/`。运行库为 `database/smart_glasses.db`，初始表结构见 `database/schema.sql`。

- `Users(user_id,name,age,gender,introduction,experience,created_at)`
- `Face_Embeddings`：一人可有多个人脸模板；512 个 `float32` 特征直接存为 SQLite BLOB（2048 字节），`.npy` 仅作兼容缓存。
- `Profile_Facts(fact_id,user_id,category,field,value,source_title,source_url,source_type,checked_on,note)`
- `App_Metadata`：数据库结构版本。
- `v_face_templates`：模板、姿态和来源联表视图。

运行时识别流程仍以 ArcFace MobileFaceNet 为准；`database.py` 的旧 `buffalo_l` 向量不能与 ArcFace 混用。人脸模板表记录 `embedding_model`，不同模型的特征必须按模型隔离。

运行时以mode=ro、query_only、参数绑定和查询预算读取；只在自有 `data/identity-cache.sqlite3` 写派生模板。年龄/性别等为空时不推测。

## 对应与同步

头像文件名为唯一姓名或user_id；多头像放 `images/<user_id>/`。重名需编号或显式配置 `identity_name_ids`。

启动和后台约2秒扫描；以内容SHA-256检测替换，单脸提取成功后用事务更新派生图库。删除、损坏或无法对应的图片不继续保留旧模板；界面显示错误。每次资料查询重新读SQLite，资料修改无须重启。

## 资料问答

研究→research；课程→teaching；学历→education；既往工作→employment；登记职务→appointment；论文→publication；荣誉→honor；联系方式→contact。原字段、值、日期与备注保留在回答详情；历史任职不会自动改称今天的事实。

新用户没有Profile_Facts时，Users.introduction/experience可使用明确的逐行字段：

```text
研究方向：机器人感知
专业：ECE
邮箱：example@example.com
```

这些字段标记来源为Users.introduction/Users.experience，不伪造网址或核验日期。一般介绍可引用简介原文；未登记的信息明确返回没有登记，不把专业协调职务当成学位专业。

明确姓名可直接查库；“他/她”依赖当前画面中单个已识别人脸。多人、未知人脸和已删除人员不会拿其他人的资料回答。

## 新增流程

在 `Users` 创建资料，再放有效头像即可。运行时从原图自动建立统一 512 维缓存。

## 数据库维护

以下命令在 `database` 目录执行：

```powershell
python database.py health
python database.py backup
python database.py merge --source-id 6 --target-id 56
python create_demo_database.py
```

- `health` 检查 SQLite 完整性、外键、孤儿模板和 512 维向量数量。
- `backup` 使用 SQLite 在线备份 API，兼容 WAL 模式；备份完成后自动做完整性检查。
- `merge` 先合并资料中的非空字段，再移动模板并删除重复用户。
- `cleanup` 只在向量 BLOB 和 `.npy` 缓存都不存在时删除模板，不会仅因缓存缺失删除有效特征。

`python create_demo_database.py` 只重建本地的 `demo_smart_glasses.db`，使用虚构姓名和随机测试向量，不会替换运行库。仓库只保存建表语句和生成脚本。不要提交数据库、头像、特征缓存或 `profiles.json`。

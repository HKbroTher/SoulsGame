# OFFSET® · 4v4 团队死斗

四张原创竞技场。开局前选择地图，每次部署前可重新选择配装。率先拿到 40 分的队伍获胜，8 分钟到时按比分结算，同分为平局。

![作战大厅](offset/shots/lobby.jpg)

## 地图选择

在大厅点击地图名，或按 M、手柄 View / Create 打开地图选择。手柄用方向键选图，按 A / × 确认。选图偏好保存在浏览器中。联机房间由第一位部署的玩家定图，后加入者跟随房间。死亡后可换配装，地图在本局结束前固定。

| [01 折光站 · REFRACT](offset/map0.jpg) | [02 日蚀阵列 · UMBRA](offset/map1.jpg) |
| --- | --- |
| ![折光站](offset/map0.jpg) | ![日蚀阵列](offset/map1.jpg) |
| 两翼阶梯通往空中连桥。弹射垫可以抢占侧台。 | 沿纵向高架争夺长线视野，或在桥下穿行，借散热塔绕侧。 |
| [03 暴雨港 · SQUALL](offset/map2.jpg) | [04 孢子穹顶 · BLOOM](offset/map3.jpg) |
| ![暴雨港](offset/map2.jpg) | ![孢子穹顶](offset/map3.jpg) |
| 货柜区上方有两条横向栈桥。通过侧边连廊可绕回另一端。 | 交错阶梯和两侧弹射垫通往中央花台，外圈温室提供掩体。 |

地图预览由游戏内固定高位镜头拍摄，隐藏了人物和 HUD。

## 本地启动

安装 Node.js 22 或更高版本。在终端运行以下命令。

```sh
git clone --branch feature/offset-tdm --single-branch https://github.com/HKbroTher/SoulsGame.git
cd SoulsGame
npm ci
npm start
```

已有仓库可执行 `git fetch origin` 和 `git switch feature/offset-tdm`，再安装依赖、启动服务。用支持 WebGL 2 的桌面浏览器打开 [localhost:3000](http://localhost:3000)，选好配装后点「部署出击」。用 Esc 释放鼠标。端口由环境变量 `PORT` 控制。

只玩本地模式也可以在仓库根目录运行 `python3 -m http.server 3000`，无需安装 npm 依赖。直接双击 HTML 无法加载模块。旧项目《缄钟修院》仍在 [main 分支](https://github.com/HKbroTher/SoulsGame/tree/main)，静态服务也可以打开 [abbey.html](http://localhost:3000/abbey.html)。

![第一人称实机画面](offset/shots/arena.jpg)

![角色和装备细节](offset/shots/runner.jpg)

[查看上一版同机位画面](offset/shots/previous.jpg) · [中央连桥实机画面](offset/shots/bridge.jpg)

以上战斗场地图片用游戏本身的 WebGL 渲染器固定镜头和角色位置拍摄。近景图隐藏了 HUD。角色由可变截面曲面、贴合曲面的嵌片和分层装甲组成，同队角色共享网格并独立驱动姿势。场景和装备使用独立的金属、陶瓷、织物和混凝土材质。环境反射由程序生成，采用预过滤的高动态范围环境光照。

## 一起玩

- 本地对战由七名电脑选手补齐。暂停和死亡后的配装选择会冻结模拟。
- 使用 `npm start` 启动联机服务。在大厅右上角切换比赛模式，输入 4–10 位字母或数字的房间码，点击「使用房间」后部署。同一局的玩家要打开同一个服务器地址，并使用同一个房间码。局域网内其他人使用主机的局域网地址和端口，不能各自打开 localhost。
- 第一人部署时立即开局，后加入者依次替换两队的电脑选手，最多八人。离开后由电脑接管。联机时打开菜单或选择配装不会暂停对局。结算后所有人回到大厅，再次使用同一房间码可开下一场。
- 服务器以 60 Hz 裁定移动、命中、得分、冷却和重生，以 20 Hz 下发状态。浏览器负责本地移动预测和视角，不上传伤害值。适合熟人私房，未提供账号、公共匹配、反作弊服务或公网托管。远程使用手柄需安全上下文，建议 HTTPS 并代理同源 WebSocket 路径 `/play`。

## 操作

| 动作 | 键鼠 | 标准手柄 |
|---|---|---|
| 移动 / 视角 | WASD / 鼠标 | 左 / 右摇杆 |
| 射击 / 瞄准 | 鼠标左 / 右键 | RT / LT |
| 疾跑 | 按住左 Shift 向前 | 按住 L3 向前，可开启自动疾跑 |
| 跳跃 / 攀越 | 空格 | A / × |
| 蹲伏 / 滑铲 | 按住 C | B / ○ |
| 换弹 / 切换主副手 | R / E 或滚轮 | X / Y |
| 战术技能 | Q | LB |
| 队伍标记 | 鼠标中键 | RB |
| 计分板 | 按住 Tab | View / Create |
| 暂停菜单 | Esc | Menu / Options |
| 选择地图 | M | View / Create |
| 大厅切换 / 部署 | 1、2、3 或方向键 / 回车 | 方向键 / A |

在「设置」中点击某个动作再按新键，可改键盘、鼠标和标准手柄按钮。已有绑定会自动互换，Esc 和手柄 Menu 保留给系统菜单。改键、视野、灵敏度、音量、手柄辅助强度以及最近 30 场完赛记录保存在当前浏览器。手柄辅助仅对视线内无出生保护的对手减速，推杆时小幅修正视角，强度设为零即可关闭。振动取决于设备与浏览器。

### 操作手感

- 「设置」中的开镜倍率同时影响鼠标和手柄。手柄死区越小，轻推摇杆越敏感。曲线强度为零时响应为线性，调高后轻推更适合微调。
- 滑跳后松开方向仍可滑行。空中推向侧方可修正轨迹。带着足够速度落地时，提前按住蹲伏可在滑铲冷却结束后接滑。
- 视野随移动速度平滑变化，落地时镜头轻微下沉。开镜会减小侧倾与落地震动。移动参数均独立实现，未使用其他游戏文件或对原作做逐帧标定。

## 战术

| 配装 | 主手 | 技能 |
|---|---|---|
| 突击 | VECTOR / 09 脉冲步枪 | 相位冲刺，沿移动方向快速位移，冷却 7 秒 |
| 游击 | FLUX / 22 速射冲锋枪 | 跃升，快速上高台，冷却 6 秒 |
| 侦察 | PRISM / 7 精确步枪 | 修复 55 点护盾，冷却 12 秒 |

三套均携带 DOT / 4 副手。疾跑达到速度后按住蹲伏滑铲，接跳跃可保留部分动量。出生有 1.6 秒保护，开火立即解除。基础生命 100，护盾 75，脱战 4.2 秒后开始恢复。队伍标记持续 5 秒。每次阵亡有 2.5 秒等待，随后可重新选配装。

## 测试与资源

- `npm test` 检查曲面网格、纹理坐标、材质批次，并运行移动、遮挡、手柄辅助、绑定交换、配装、得分、整场模拟和多客户端 WebSocket 测试。
- `npm run browser` 启动临时服务器和本机 Chromium，验证改键、模拟手柄、死亡换装、结算、输入设备切换、联机暂停与离开。默认浏览器路径为 `/usr/bin/chromium`，可通过环境变量 `CHROME_BIN` 指定。测试会在页面中设置死亡及时间到期条件以缩短等待。
- 地图、角色、第一人称装备、标识、粒子与合成音效由项目代码生成。大厅角色图为本项目生成的原创图像。未使用参考游戏的模型、贴图或音频。
- 实机所用扫描贴图来自 [Poly Haven](https://polyhaven.com/license)，采用 CC0 许可。[Metal Plate 02](https://polyhaven.com/a/metal_plate_02)、[Denim Fabric 04](https://polyhaven.com/a/denim_fabric_04)、[Painted Concrete 02](https://polyhaven.com/a/painted_concrete_02) 提供法线和粗糙度，[Smooth Concrete Floor](https://polyhaven.com/a/smooth_concrete_floor) 同时提供地面颜色。颜色和反射强度在渲染中调整。
- Three.js、BufferGeometryUtils 和 [RoundedBoxGeometry](https://github.com/mrdoob/three.js/blob/r170/examples/jsm/geometries/RoundedBoxGeometry.js) 见 [MIT 许可](lib/LICENSE)。Anton 字体来自 [Google Fonts](https://github.com/google/fonts/tree/main/ofl/anton)，见 [OFL](offset/OFL.txt)。联机服务使用 ws，开发测试使用 Playwright Core。旧项目素材来源见 [CREDITS.md](CREDITS.md)。

# 缄钟修院 · Abbey of Silence

一座在峡谷上叠建的修院。守夜人死后，钟声会带走他们的姓名。第十三位守钟人封死了通往大殿的铁闸。

![骑士实机近景](assets/title.jpg)

![守夜庭实机画面](assets/gameplay.jpg)

## 开始游戏

在仓库根目录运行 `python3 -m http.server 3000`，用支持 WebGL 2 的桌面浏览器打开 [localhost:3000](http://localhost:3000)。点击画面捕获鼠标。资源已经包含在仓库中，无需 npm 安装。直接双击 HTML 会受浏览器模块加载限制。

| 操作 | 按键 |
|---|---|
| 移动、疾跑 | WASD、左 Shift |
| 转向、切换锁定 | 鼠标、Q |
| 轻击、重击 | 左键、右键 |
| 翻滚、饮药 | 空格、R |
| 交互、暂停 | E、Esc |
| 结局后开始新轮回 | N |

## 路线与遭遇（含剧透）

- 从守夜庭北行，铁闸前的孤兵用于熟悉距离。向西越过忏悔桥，避免在狭窄处同时惊动长阶口的两名守卫。登上西廊后，西北角藏有磨石。
- 从余火向东下行，沉骨径通向地下五米的灰墓。击败守杯人可把药量上限从四次提高到六次。沿墓道向西穿过归途下方，在竖井旁按 E 到达上方十一米的西廊。竖井可双向使用。
- 穿过列王廊后先向南下阶，贴近铁闸拉起捷径。回余火休息会恢复药量并重置普通敌人。持有至少 150 烬时，休息会自动消耗 150 烬提高生命上限。
- 向北进入无声大殿。注意守钟人举臂的时间差，半血后听钟声，朝金环翻滚。胜利后站到悬钟下按 E。

浏览器本地保存捷径、强化、拾取物、余烬、死亡遗失位置和首领状态。刷新从余火开始。再次死亡会覆盖未回收的余烬。

![无声大殿实机画面](assets/boss.jpg)

## 实现与验证

四套独立的 GLB 蒙皮角色分别对应巡夜骑士、重甲卫士、骷髅和守钟人。动作根据骨骼局部坐标和攻击时序实时计算。场景由程序化建筑、扫描石材和独立场景模型组成。九件模型首次加载约 50 MB，建议使用开启硬件加速的桌面浏览器。

移动使用带高程的矩形区域和柱体碰撞，边缘限制通行，竖井用交互切换层级。运行 `node tests/check.mjs` 检查路线连通和关键状态。该测试替换了渲染接口，战斗部分使用静止目标。运行 `node tests/art.mjs` 读取真实 GLB 几何和骨骼，检查人物高度、贴地位置及攻击各阶段是否存在无效变换。建议使用 Node.js 22 或更新版本。

## 第三方资源

- [角色和场景模型的原作者、源地址、CC BY 4.0 许可及修改说明](CREDITS.md)

- [Three.js r170](https://github.com/mrdoob/three.js/tree/r170) 与 GLTFLoader、SkeletonUtils、BufferGeometryUtils，MIT，见 [lib/LICENSE](lib/LICENSE)。工具模块的导入路径改为本地相对路径。
- [Poly Haven](https://polyhaven.com/license) 的 CC0 纹理与天空。使用了 [Medieval Blocks 02](https://polyhaven.com/a/medieval_blocks_02)、[Cobblestone Floor 08](https://polyhaven.com/a/cobblestone_floor_08)、[Stone Floor](https://polyhaven.com/a/stone_floor)、[Rock Wall 02](https://polyhaven.com/a/rock_wall_02) 和 [Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)。天空经灰度和对比度处理。

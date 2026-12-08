# 天气鸭鸭 · Weather Duck

一只戴赛博护目镜的鸭鸭天气挂件，会随天气换装，还会说治愈系的话。电脑（Windows 桌面置顶挂件）和手机（PWA）都能用。

![weather duck](weather-duck/icon-512.png)

## 功能

- **天气联动换装**：晴天转光环、下雨撑伞、下雪戴帽、低温围围巾、打雷冒闪电、夜里头顶小星星
- **治愈系文案**：按天气和时段随机冒一句话
- **实时天气**：温度、体感、最高最低、湿度、风速、紫外线、日出日落、降水量、三天预报
- **带伞提醒**：按未来 3 小时降水概率分四档提醒，卡片变色
- **穿搭建议**：按温度分档，叠加雨雪/大风/紫外线等修正，最多 3 条
- **定位**：
  - 浏览器/GPS 定位（精确到区）
  - IP 定位兜底（精确到城市，并用城市校验自动套用记住的常用区）
  - 城市/区县搜索，搜索过的精确区会被记住
- **其他**：℃/℉ 切换、昼夜切换、迷你模式、离线缓存、位置记忆

## 目录结构

```
.
├── weather-duck/            # 网页版（PWA）
│   ├── index.html           # 单文件应用：页面 + 样式 + 逻辑
│   ├── manifest.webmanifest # PWA 清单
│   ├── sw.js                # 离线缓存
│   └── icon-*.png           # 应用图标
└── weather-duck-desktop/    # Windows 桌面挂件（Electron）
    ├── main.js              # 主进程：透明无边框窗、置顶、托盘、单实例
    ├── preload.js           # 预加载桥接
    ├── web/                 # 渲染层（复用网页版页面）
    ├── package.json
    └── icon.ico
```

## 运行

### 网页版

直接用浏览器打开仓库里的 [weather-duck/index.html](weather-duck/index.html)，或部署到任意静态托管。数据来自 [Open-Meteo](https://open-meteo.com/)（免密钥）。

> 提示：仓库里的 `index.html` 点开看到的是**源码**。想直接看运行效果，打开**在线演示**：https://weather-duck.app.workbuddy.host/?sharecode=ZDRNTQGFWB （手机浏览器打开后「添加到主屏幕」即可当桌面小组件用）。

手机「添加到主屏幕」后即可当桌面小组件用。

### Windows 桌面挂件

```bash
cd weather-duck-desktop
npm install
npm start          # 开发运行
npm run package    # 打包为 dist/WeatherDuck-win32-x64/WeatherDuck.exe
```

打包后的 exe 双击运行即可：

- 透明无边框，系统级置顶（`screen-saver` 级别），浮在所有普通窗口之上
- 按住卡片任意位置拖动，按钮不受影响
- 右下角托盘常驻：单击显示/隐藏，右键可切完整/迷你、开关置顶、开机自启、刷新、退出
- 位置、迷你模式、常用区自动记住

> 说明：Electron 依赖体积较大（约 285MB），`node_modules/` 和 `dist/` 未纳入仓库，需本地 `npm install` + `npm run package` 生成。

## 定位精度说明

网络 IP 定位只能到城市中心点（例如南京会落在鼓楼区一带），无法得知真实所在区。因此：

- 点「◎」时先用 IP 确认城市，再套用记住的精确区（桌面版预置了南京市江宁区，可搜索其他区覆盖）
- 若设备提供真实 GPS 坐标（如手机浏览器授权定位），则直接精确到区
- 出差到别的城市时城市校验会失效，自动切换到新城市，不会错套旧区

## 数据源

- 天气与预报：[Open-Meteo](https://open-meteo.com/)（免密钥）
- 城市/区县搜索：[Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api)
- IP 定位：[ipinfo.io](https://ipinfo.io/)
- 坐标反查中文地名：[BigDataCloud](https://www.bigdatacloud.com/free-tools/reverse-geocode-client)

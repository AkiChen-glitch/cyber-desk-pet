# Windows 电脑桌宠

一个使用 Python 和 PySide6 制作的无边框、透明背景、窗口置顶桌宠。

## 运行

直接双击 `启动桌宠.bat`，或者在项目目录打开 PowerShell：

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

首次运行会创建 `.venv` 并安装依赖，之后会直接启动桌宠。

## 操作

- 左键拖动：移动桌宠
- 左键单击：立即显示一句话并切换表情
- 左键双击：在完整小人和微缩小球形态之间切换
- 左键拖动：移动桌宠（移动超过系统拖拽阈值后才判定为拖动）
- 右键“发型”：切换原发型或单侧小马尾
- 右键“表情”：切换默认、开心、生气和困倦
- 右键还可以打招呼、开启随机散步、回到右下角或退出
- 随机散步会播放四帧侧面走路动画，并随方向自动翻转
- 对话气泡为白底黑字，贴近桌宠可见边缘且不遮挡人物
- 单击文字显示 8 秒；静置状态下每 20 秒自动切换一条文字
- 退出后会记住桌宠位置

## 图形化编辑界面

双击 `edit-ui.bat` 用 Qt Designer 打开这两个界面文件。

- `assets/ui/pet_settings.ui` 是设置面板。可以拖动控件、编辑标签、调整布局和样式。
- `assets/ui/pet_menu.ui` 是右键圆形菜单。用画布右上角的切页箭头切换主菜单、发型和表情。移动按钮可调整围绕角色的方向。靠近屏幕边缘时，桌宠会自动安排按钮位置。

在属性编辑器里双击 `styleSheet` 可改颜色、字号和圆角。保留控件的 `objectName`，程序用它绑定按钮和滑块。按 `Ctrl+R` 预览静态界面，保存后用 `启动桌宠.bat` 重启桌宠即可看到实际动画。

## 修改桌宠文字

打开 `main.py`，在文件顶部的“在这里编辑桌宠文字”区域修改：

- `STARTUP_GREETING`：启动问候语
- `MENU_GREETING`：右键“打个招呼”的文字
- `CLICK_MESSAGES`：单击人物时随机显示的文字
- `IDLE_MESSAGES`：静置提醒随机显示的文字

每条随机文字格式为 `("表情", "文字")`，可用表情名为 `neutral`、`happy`、`angry`、`sleepy`。

## 打包 EXE

先至少运行一次 `start.ps1`，再执行：

```powershell
powershell -ExecutionPolicy Bypass -File .\build.ps1
```

输出文件位于 `dist\CyberPet\CyberPet.exe`。

## 换成自己的角色

当前角色由 `main.py` 的 `paintEvent` 绘制，不依赖图片素材。后续可将角色替换为透明 GIF 或 PNG 序列，并为待机、行走、点击分别准备动画。

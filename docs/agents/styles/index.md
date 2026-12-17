# 全局样式

在 `src/styles/` 下定位。tokens.css 维护尺寸、颜色和主题，base.css 维护公共样式，index.css 控制加载顺序。

样式只消费令牌，根目录 showcase.html 与应用共用同一文件。

令牌预览页按颜色、文字排版、间距、圆角与边框、阴影与层级、布局尺寸、动效与状态分组。修改令牌后同步 showcase.html 的 defs 名称映射，执行 npm run workbench 校验各分类与源码变量一一对应。图形中的尺寸条按比例缩放，文字预览上限为 30px，原始值保留在卡片上。

# 设备影子服务 (Device Shadow Service)

基于 MQTT 和 HTTP 实现的设备影子服务，设备通过 MQTT 上报状态（Reported），用户通过 HTTP API 设置期望状态（Desired），服务端自动计算两者差异（Delta）并推送给设备。

## 技术栈

- **运行时**: Node.js
- **Web 框架**: Express.js
- **主数据库**: MongoDB（存储当前设备影子）
- **时序数据库**: InfluxDB（存储历史版本数据）
- **MQTT 客户端**: MQTT.js
- **对象文档映射**: Mongoose

## 项目结构

```
W5/
├── src/
│   ├── config/
│   │   └── database.js          # MongoDB 连接配置
│   ├── controllers/
│   │   └── shadowController.js  # HTTP API 控制器
│   ├── models/
│   │   └── DeviceShadow.js      # 设备影子数据模型
│   ├── routes/
│   │   └── shadowRoutes.js      # API 路由定义
│   ├── services/
│   │   ├── mqttService.js       # MQTT 客户端服务
│   │   └── shadowService.js     # 影子业务逻辑
│   ├── app.js                   # Express 应用配置
│   └── index.js                 # 服务启动入口
├── .env                         # 环境变量配置
├── package.json                 # 项目依赖
└── README.md                    # 项目说明
```

## 设备影子文档结构

```json
{
  "deviceId": "device-001",
  "state": {
    "reported": {
      "temperature": 25,
      "humidity": 60,
      "status": "online"
    },
    "desired": {
      "temperature": 28,
      "status": "online"
    },
    "delta": {
      "temperature": 28
    }
  },
  "version": 3,
  "metadata": {
    "reported": {
      "temperature": { "timestamp": "2024-01-01T00:00:00Z" }
    },
    "desired": {
      "temperature": { "timestamp": "2024-01-01T00:00:00Z" }
    }
  },
  "lastUpdated": "2024-01-01T00:00:00Z"
}
```

- **reported**: 设备实际上报的状态
- **desired**: 用户期望的状态
- **delta**: reported 与 desired 之间的差异（服务端自动计算）
- **version**: 文档版本号，每次更新自动递增

## 环境准备

1. 安装 Node.js (>= 16.x)
2. 安装并启动 MongoDB
3. 安装并启动 MQTT Broker (如 EMQX、Mosquitto 等)

## 安装与配置

1. 安装依赖：

```bash
npm install
```

2. 配置环境变量（修改 `.env` 文件）：

```env
PORT=3000

MONGODB_URI=mongodb://localhost:27017/device_shadow

MQTT_BROKER_URL=mqtt://localhost:1883
MQTT_USERNAME=your_username
MQTT_PASSWORD=your_password

MQTT_TOPIC_REPORTED=devices/+/reported
MQTT_TOPIC_DELTA_PREFIX=devices/
```

## 启动服务

```bash
npm start
```

或开发模式：

```bash
npm run dev
```

## MQTT 主题规范

### 设备上报状态

- **Topic**: `devices/{deviceId}/reported`
- **QoS**: 1
- **Payload**:

```json
{
  "state": {
    "temperature": 25,
    "humidity": 60,
    "status": "online"
  }
}
```

或直接发送状态对象：

```json
{
  "temperature": 25,
  "humidity": 60,
  "status": "online"
}
```

### 设备接收 Delta

- **Topic**: `devices/{deviceId}/delta`
- **QoS**: 1
- **Payload**:

```json
{
  "version": 3,
  "state": {
    "temperature": 28
  },
  "timestamp": "2024-01-01T00:00:00Z"
}
```

## HTTP API 文档

### 健康检查

```
GET /health
```

响应示例：

```json
{
  "success": true,
  "message": "Device Shadow Service is running",
  "timestamp": "2024-01-01T00:00:00Z"
}
```

### 获取所有设备影子列表

```
GET /api/shadows?limit=100&skip=0
```

查询参数：
- `limit`: 返回数量（默认 100）
- `skip`: 跳过数量（默认 0）

### 创建设备影子

```
POST /api/shadows/{deviceId}
```

### 获取指定设备影子

```
GET /api/shadows/{deviceId}
```

### 删除设备影子

```
DELETE /api/shadows/{deviceId}
```

### 更新期望状态 (Desired)

```
PATCH /api/shadows/{deviceId}/desired
Content-Type: application/json

{
  "state": {
    "temperature": 28,
    "mode": "auto"
  }
}
```

**注意**: 更新后如果存在 delta，服务端会自动通过 MQTT 推送给设备。

### 更新上报状态 (Reported)

```
PATCH /api/shadows/{deviceId}/reported
Content-Type: application/json

{
  "state": {
    "temperature": 25,
    "humidity": 60
  }
}
```

### 获取设备 Delta

```
GET /api/shadows/{deviceId}/delta
```

响应示例：

```json
{
  "success": true,
  "data": {
    "version": 3,
    "delta": {
      "temperature": 28,
      "mode": "auto"
    }
  }
}
```

### 查询设备影子历史记录

```
GET /api/shadows/{deviceId}/history?startTime=&endTime=&limit=100
```

查询参数：
- `startTime`: 开始时间（ISO 格式，如 2024-01-01T00:00:00Z）
- `endTime`: 结束时间（ISO 格式）
- `limit`: 返回数量限制（默认 100）

响应示例：

```json
{
  "success": true,
  "count": 2,
  "data": [
    {
      "timestamp": "2024-01-01T12:00:00Z",
      "version": 3,
      "state": {
        "reported": { "temperature": 25 },
        "desired": { "temperature": 28 },
        "delta": { "temperature": 28 }
      }
    }
  ]
}
```

### 获取时间轴数据（用于前端时间轴组件）

```
GET /api/shadows/{deviceId}/timeline?startTime=&endTime=&limit=100
```

查询参数同上。此接口返回精简的时间轴点信息，适合前端渲染时间轴组件。

响应示例：

```json
{
  "success": true,
  "data": {
    "deviceId": "device-001",
    "range": {
      "start": "2024-01-01T00:00:00Z",
      "end": "2024-01-02T00:00:00Z"
    },
    "count": 5,
    "points": [
      { "timestamp": "2024-01-01T12:00:00Z", "version": 3 },
      { "timestamp": "2024-01-01T11:00:00Z", "version": 2 }
    ],
    "history": [
      {
        "timestamp": "2024-01-01T12:00:00Z",
        "version": 3,
        "state": { "reported": {}, "desired": {}, "delta": {} }
      }
    ]
  }
}
```

### 查询指定时刻的影子状态

```
GET /api/shadows/{deviceId}/at-time?timestamp=2024-01-01T12:00:00Z
```

查询参数：
- `timestamp`: 指定的时间点（ISO 格式）

### 比较两个时间点的状态差异

```
GET /api/shadows/{deviceId}/compare?fromTimestamp=&toTimestamp=
```

查询参数：
- `fromTimestamp`: 起始时间点
- `toTimestamp`: 结束时间点

响应示例：

```json
{
  "success": true,
  "data": {
    "from": { "timestamp": "...", "version": 1, "state": {...} },
    "to": { "timestamp": "...", "version": 3, "state": {...} },
    "changes": {
      "reported": {
        "added": { "newField": "value" },
        "removed": { "oldField": "value" },
        "updated": {
          "temperature": { "from": 25, "to": 28 }
        }
      },
      "desired": { ... }
    }
  }
}
```

## 历史版本回溯功能

### 功能说明

每次设备影子更新（无论是设备通过 MQTT 上报还是用户通过 HTTP API 修改期望状态），服务端会自动将完整的影子状态写入 InfluxDB 时序数据库。用户可以通过上述 API 查询历史状态，实现时间轴浏览和状态回溯。

### InfluxDB 配置

需要在 `.env` 文件中配置以下参数：

```env
INFLUXDB_URL=http://localhost:8086
INFLUXDB_TOKEN=your-influxdb-token
INFLUXDB_ORG=your-org
INFLUXDB_BUCKET=device_shadow_history
INFLUXDB_ENABLED=true
```

如果 `INFLUXDB_ENABLED` 设置为 `false` 或配置不完整，历史功能会被禁用，但不影响核心的设备影子功能。

### 数据存储结构

每条历史记录包含以下信息：
- **timestamp**: 记录时间戳（InfluxDB 自动索引）
- **deviceId**: 设备 ID（标签，用于快速过滤）
- **source**: 数据来源（`mqtt` 或 `api`）
- **version**: 影子版本号
- **reported_json**: 上报状态的完整 JSON
- **desired_json**: 期望状态的完整 JSON
- **delta_json**: Delta 的完整 JSON
- 扁平化字段：状态中的数字、布尔、字符串字段会被展开为独立字段，便于 InfluxDB 的聚合查询

### 前端时间轴组件建议

1. 使用 `/api/shadows/{deviceId}/timeline` 接口获取时间轴点数据
2. 渲染时间轴时，每个点显示版本号和时间
3. 用户点击某个时间点时，调用 `/api/shadows/{deviceId}/at-time` 获取该时刻的完整状态
4. 支持两个时间点的比较功能，调用 `/api/shadows/{deviceId}/compare` 展示差异

## 工作流程

1. **设备上线**: 设备连接到 MQTT Broker
2. **设备上报**: 设备定时或在状态变化时，向 `devices/{deviceId}/reported` 发布当前状态
3. **服务端处理**: 服务端接收到上报后，更新数据库中的 reported 状态
4. **用户操作**: 用户通过 HTTP API 设置期望状态 (desired)
5. **Delta 计算**: 服务端自动计算 reported 与 desired 的差异
6. **Delta 推送**: 如果存在差异，服务端将 delta 推送到 `devices/{deviceId}/delta`
7. **设备执行**: 设备接收到 delta 后，根据差异调整自身状态
8. **状态同步**: 设备调整完成后，再次上报新的状态，直到 delta 为空

## Delta 计算规则

Delta 计算采用深度对比算法，仅返回 `desired` 中有但 `reported` 中不存在或值不同的字段：

- 新增字段：如果 `desired` 中有而 `reported` 中没有的字段，会出现在 delta 中
- 值不同：如果同名字段值不同，会出现在 delta 中
- 对象嵌套：支持嵌套对象的深度对比
- 数组处理：数组作为整体比较，不进行元素级对比

示例：

```javascript
// reported
{
  "temperature": 25,
  "humidity": 60,
  "config": {
    "mode": "cool"
  }
}

// desired
{
  "temperature": 28,
  "config": {
    "mode": "heat",
    "fanSpeed": "high"
  },
  "power": "on"
}

// delta
{
  "temperature": 28,
  "config": {
    "mode": "heat",
    "fanSpeed": "high"
  },
  "power": "on"
}
```

## 示例测试

### 使用 curl 测试 HTTP API

1. 设置期望状态：

```bash
curl -X PATCH http://localhost:3000/api/shadows/device-001/desired \
  -H "Content-Type: application/json" \
  -d '{"state": {"temperature": 28, "mode": "auto"}}'
```

2. 查看设备影子：

```bash
curl http://localhost:3000/api/shadows/device-001
```

3. 查看 Delta：

```bash
curl http://localhost:3000/api/shadows/device-001/delta
```

### 使用 mosquitto_pub 模拟设备上线

```bash
mosquitto_pub -t devices/device-001/online \
  -m '{"status": "online"}'
```

### 使用 mosquitto_pub 模拟设备上报

```bash
mosquitto_pub -t devices/device-001/reported \
  -m '{"temperature": 25, "humidity": 60}'
```

### 使用 mosquitto_sub 监听 Delta（启用保留消息）

```bash
mosquitto_sub -t devices/device-001/delta -v
```

**注意**: 使用 `-v` 参数可以看到主题，并且会立即收到保留消息。

## 许可证

MIT

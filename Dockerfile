FROM node:18-alpine

WORKDIR /app

# 安装 better-sqlite3 编译依赖
RUN apk add --no-cache python3 make g++ gcc

# Copy dependency files
COPY package*.json ./

# Install dependencies
RUN npm install --production

# 清理编译依赖（减小镜像体积）
RUN apk del python3 make g++ gcc

# Copy source code
COPY . .

# 创建数据目录（Railway 会挂载 volume 到这里）
RUN mkdir -p /app/data

# Expose port
EXPOSE 3000

# Start command
CMD ["node", "server.js"]

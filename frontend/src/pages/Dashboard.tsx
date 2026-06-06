import { useState, useEffect } from "react";
import {
  Card,
  Row,
  Col,
  Statistic,
  List,
  Tag,
  Table,
  Typography,
  Spin,
  Empty,
} from "antd";
import {
  FileTextOutlined,
  TeamOutlined,
  ClockCircleOutlined,
  StarOutlined,
  WarningOutlined,
  ThunderboltOutlined,
  HourglassOutlined,
} from "@ant-design/icons";
import ReactECharts from "echarts-for-react";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { useAuthStore } from "../store/authStore";
import { statsAPI, applicationAPI, serviceItemAPI } from "../services/api";
import {
  DashboardStats,
  statusTextMap,
  statusColorMap,
  categoryTextMap,
  Application,
  ServiceItem,
} from "../types";

const { Title } = Typography;

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [trendData, setTrendData] = useState<any[]>([]);
  const [recentApps, setRecentApps] = useState<Application[]>([]);
  const [serviceItems, setServiceItems] = useState<ServiceItem[]>([]);
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const isEnterprise = user?.role === "enterprise";

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const [statsData, trendRes, appsRes, itemsRes] = await Promise.all([
          statsAPI.dashboard(),
          statsAPI.trend({ days: 7 }),
          applicationAPI.list({ pageSize: 5 }),
          serviceItemAPI.list(),
        ]);
        setStats(statsData);
        setTrendData(trendRes);
        setRecentApps(appsRes.data || []);
        setServiceItems(itemsRes);
      } catch (error) {
        console.error("Failed to load dashboard data:", error);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const urgencyTag = (level: string) => {
    const color =
      level === "red" ? "red" : level === "yellow" ? "orange" : "blue";
    const text =
      level === "red" ? "超时" : level === "yellow" ? "临近" : "正常";
    return <Tag color={color}>{text}</Tag>;
  };

  const trendChartOption = {
    tooltip: { trigger: "axis" },
    grid: { left: "3%", right: "4%", bottom: "3%", containLabel: true },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: trendData.map((d) => dayjs(d.date).format("MM/DD")),
    },
    yAxis: { type: "value" },
    series: [
      {
        name: "申请量",
        type: "line",
        smooth: true,
        areaStyle: { opacity: 0.3 },
        itemStyle: { color: "#1890ff" },
        data: trendData.map((d) => d.count),
      },
    ],
  };

  const categoryChartOption = stats
    ? {
        tooltip: { trigger: "item" },
        legend: { bottom: "0" },
        series: [
          {
            type: "pie",
            radius: ["40%", "70%"],
            avoidLabelOverlap: false,
            itemStyle: { borderRadius: 8, borderColor: "#fff", borderWidth: 2 },
            data: Object.entries(stats.categoryCounts).map(([key, value]) => ({
              value,
              name: categoryTextMap[key] || key,
            })),
          },
        ],
      }
    : {};

  const statusChartOption = stats
    ? {
        tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
        grid: { left: "3%", right: "4%", bottom: "3%", containLabel: true },
        xAxis: {
          type: "category",
          data: Object.keys(stats.statusCounts).map(
            (k) => statusTextMap[k as keyof typeof statusTextMap] || k,
          ),
          axisLabel: { rotate: 0 },
        },
        yAxis: { type: "value" },
        series: [
          {
            type: "bar",
            barWidth: "50%",
            itemStyle: {
              color: (params: any) => {
                const colors = [
                  "#1890ff",
                  "#52c41a",
                  "#faad14",
                  "#ff4d4f",
                  "#722ed1",
                  "#13c2c2",
                ];
                return colors[params.dataIndex % colors.length];
              },
              borderRadius: [4, 4, 0, 0],
            },
            data: Object.values(stats.statusCounts),
          },
        ],
      }
    : {};

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <Title level={3} style={{ margin: 0 }}>
          {isEnterprise ? "欢迎使用经心办政企服务平台" : "运营数据看板"}
        </Title>
        <p className="text-gray-500 mt-1">
          {isEnterprise
            ? "便捷办理各类政务服务，实时跟踪办理进度"
            : "实时监控办件情况，高效管理企业服务"}
        </p>
      </div>

      <Row gutter={[16, 16]} className="mb-6">
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card card-hover" bordered={false}>
            <Statistic
              title={<span className="text-white/80">办件总量</span>}
              value={stats?.summary.totalApplications || 0}
              prefix={<FileTextOutlined />}
              valueStyle={{ color: "white" }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card
            className="stat-card stat-card-success card-hover"
            bordered={false}
          >
            <Statistic
              title={<span className="text-white/80">入驻企业</span>}
              value={stats?.summary.totalEnterprises || 0}
              prefix={<TeamOutlined />}
              valueStyle={{ color: "white" }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card
            className="stat-card stat-card-info card-hover"
            bordered={false}
          >
            <Statistic
              title={<span className="text-white/80">一日办结率</span>}
              value={stats?.summary.oneDayRate || 0}
              suffix="%"
              prefix={<ThunderboltOutlined />}
              valueStyle={{ color: "white" }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card
            className="stat-card stat-card-warning card-hover"
            bordered={false}
          >
            <Statistic
              title={<span className="text-white/80">企业满意度</span>}
              value={stats?.summary.avgRating || "0"}
              prefix={<StarOutlined />}
              valueStyle={{ color: "white" }}
              suffix={<span className="text-sm text-white/70">/ 5.0</span>}
            />
          </Card>
        </Col>
      </Row>

      {!isEnterprise && (
        <>
          <Row gutter={[16, 16]} className="mb-6">
            <Col xs={24} sm={8}>
              <Card className="card-hover">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-yellow-50 flex items-center justify-center">
                    <HourglassOutlined className="text-xl text-yellow-500" />
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-yellow-600">
                      {stats?.summary.yellowCount || 0}
                    </div>
                    <div className="text-sm text-gray-500">
                      临近超时（24小时内）
                    </div>
                  </div>
                </div>
              </Card>
            </Col>
            <Col xs={24} sm={8}>
              <Card className="card-hover">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center">
                    <WarningOutlined className="text-xl text-red-500" />
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-red-600">
                      {stats?.summary.redCount || 0}
                    </div>
                    <div className="text-sm text-gray-500">已超时</div>
                  </div>
                </div>
              </Card>
            </Col>
            <Col xs={24} sm={8}>
              <Card className="card-hover">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center">
                    <ClockCircleOutlined className="text-xl text-blue-500" />
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-blue-600">
                      {stats?.summary.avgDurationHours || 0}
                    </div>
                    <div className="text-sm text-gray-500">
                      平均办结时长（小时）
                    </div>
                  </div>
                </div>
              </Card>
            </Col>
          </Row>
          <Row gutter={[16, 16]} className="mb-6">
            <Col xs={24} sm={8}>
              <Card className="card-hover">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-cyan-50 flex items-center justify-center">
                    <FileTextOutlined className="text-xl text-cyan-500" />
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-cyan-600">
                      {stats?.summary.lackAcceptanceRate || 0}
                      <span className="text-sm font-normal ml-1">%</span>
                    </div>
                    <div className="text-sm text-gray-500">
                      容缺受理占比（共 {stats?.summary.lackAcceptedCount || 0}{" "}
                      件）
                    </div>
                  </div>
                </div>
              </Card>
            </Col>
            <Col xs={24} sm={8}>
              <Card className="card-hover">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-geekblue-50 flex items-center justify-center">
                    <ThunderboltOutlined className="text-xl text-geekblue-500" />
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-geekblue-600">
                      {stats?.summary.parallelAvgSpeedupHours || 0}
                      <span className="text-sm font-normal ml-1">小时</span>
                    </div>
                    <div className="text-sm text-gray-500">
                      并联审批平均提速
                    </div>
                  </div>
                </div>
              </Card>
            </Col>
            <Col xs={24} sm={8}>
              <Card className="card-hover">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center">
                    <StarOutlined className="text-xl text-green-500" />
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-green-600">
                      {stats?.summary.supplementFulfillmentRate || 0}
                      <span className="text-sm font-normal ml-1">%</span>
                    </div>
                    <div className="text-sm text-gray-500">容缺补交履约率</div>
                  </div>
                </div>
              </Card>
            </Col>
          </Row>
        </>
      )}

      <Row gutter={[16, 16]} className="mb-6">
        <Col xs={24} md={12}>
          <Card title="办件趋势（近7天）" className="card-hover">
            <ReactECharts option={trendChartOption} style={{ height: 280 }} />
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card title="事项类型分布" className="card-hover">
            <ReactECharts
              option={categoryChartOption}
              style={{ height: 280 }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} className="mb-6">
        <Col xs={24} md={12}>
          <Card title="办件状态分布" className="card-hover">
            <ReactECharts option={statusChartOption} style={{ height: 280 }} />
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card
            title="可办理事项"
            extra={
              <a onClick={() => navigate("/applications/new")}>去办理 →</a>
            }
            className="card-hover"
          >
            {serviceItems.length > 0 ? (
              <List
                dataSource={serviceItems}
                renderItem={(item) => (
                  <List.Item
                    className="cursor-pointer hover:bg-gray-50 rounded px-2 -mx-2"
                    onClick={() => navigate("/applications/new")}
                  >
                    <List.Item.Meta
                      title={item.name}
                      description={
                        <div className="flex items-center gap-2">
                          <Tag color="blue">
                            {categoryTextMap[item.category]}
                          </Tag>
                          <span className="text-gray-500 text-xs">
                            承诺办结：{item.promiseDays}个工作日
                          </span>
                        </div>
                      }
                    />
                  </List.Item>
                )}
              />
            ) : (
              <Empty description="暂无可办理事项" />
            )}
          </Card>
        </Col>
      </Row>

      <Card
        title={isEnterprise ? "我的最近申请" : "最新申请记录"}
        extra={<a onClick={() => navigate("/applications")}>查看全部 →</a>}
        className="card-hover"
      >
        {recentApps.length > 0 ? (
          <Table
            dataSource={recentApps}
            rowKey="id"
            pagination={false}
            onRow={(record) => ({
              onClick: () => navigate(`/applications/${record.id}`),
              style: { cursor: "pointer" },
            })}
          >
            <Table.Column
              title="申请编号"
              dataIndex="applicationNo"
              render={(text) => (
                <span className="font-mono text-sm">{text}</span>
              )}
            />
            <Table.Column
              title="事项名称"
              render={(_, record: any) => record.serviceItem?.name}
            />
            {!isEnterprise && (
              <Table.Column
                title="申请企业"
                render={(_, record: any) => record.enterprise?.name}
              />
            )}
            <Table.Column
              title="状态"
              dataIndex="status"
              render={(status) => (
                <Tag
                  color={statusColorMap[status as keyof typeof statusColorMap]}
                >
                  {statusTextMap[status as keyof typeof statusTextMap]}
                </Tag>
              )}
            />
            {!isEnterprise && (
              <Table.Column
                title="预警"
                dataIndex="urgencyLevel"
                render={(level) => urgencyTag(level)}
              />
            )}
            <Table.Column
              title="提交时间"
              dataIndex="createdAt"
              render={(time) => dayjs(time).format("MM/DD HH:mm")}
            />
          </Table>
        ) : (
          <Empty description="暂无申请记录" />
        )}
      </Card>
    </div>
  );
}

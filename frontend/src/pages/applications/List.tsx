import { useState, useEffect } from "react";
import {
  Card,
  Table,
  Button,
  Typography,
  App,
  Spin,
  Tag,
  Input,
  Select,
  Space,
  Tooltip,
} from "antd";
import {
  PlusOutlined,
  EyeOutlined,
  FileTextOutlined,
  SearchOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { useAuthStore } from "../../store/authStore";
import { applicationAPI, serviceItemAPI } from "../../services/api";
import {
  Application,
  ServiceItem,
  statusTextMap,
  statusColorMap,
  categoryTextMap,
  urgencyTextMap,
} from "../../types";

const { Title, Text } = Typography;
const { Option } = Select;

export default function ApplicationList() {
  const [loading, setLoading] = useState(true);
  const [applications, setApplications] = useState<Application[]>([]);
  const [serviceItems, setServiceItems] = useState<ServiceItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [status, setStatus] = useState<string>("");
  const [category, setCategory] = useState<string>("");
  const [keyword, setKeyword] = useState("");
  const [isLackFilter, setIsLackFilter] = useState(false);
  const [approvalModeFilter, setApprovalModeFilter] = useState<string>("");
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const { message } = App.useApp();
  const isEnterprise = user?.role === "enterprise";

  useEffect(() => {
    loadData();
    loadServiceItems();
  }, [page, status, category, keyword, isLackFilter, approvalModeFilter]);

  const loadData = async () => {
    try {
      setLoading(true);
      const params: any = { page, pageSize };
      if (status) params.status = status;
      if (category) params.serviceItemId = category;
      if (keyword) params.keyword = keyword;

      const res = await applicationAPI.list(params);
      let list = res.data || [];
      if (isLackFilter) {
        list = list.filter((a: Application) => a.isLackAccepted);
      }
      if (approvalModeFilter) {
        list = list.filter(
          (a: Application) =>
            a.serviceItem?.approvalMode === approvalModeFilter,
        );
      }
      setApplications(list);
      setTotal(list.length);
    } catch (error) {
      message.error("加载申请列表失败");
    } finally {
      setLoading(false);
    }
  };

  const loadServiceItems = async () => {
    try {
      const items = await serviceItemAPI.list();
      setServiceItems(items);
    } catch (error) {
      console.error("Failed to load service items:", error);
    }
  };

  const urgencyTag = (level: string) => {
    const className = `status-tag urgency-${level}`;
    return (
      <span className={className}>
        {urgencyTextMap[level as keyof typeof urgencyTextMap]}
      </span>
    );
  };

  const columns = [
    {
      title: "申请编号",
      dataIndex: "applicationNo",
      width: 180,
      render: (text: string) => (
        <span className="font-mono text-sm">{text}</span>
      ),
    },
    {
      title: "事项名称",
      dataIndex: ["serviceItem", "name"],
      key: "serviceItem.name",
      ellipsis: true,
      render: (text: string, record: Application) => (
        <div>
          <div>{text}</div>
          <Tag color="blue" className="mt-1">
            {categoryTextMap[record.serviceItem?.category] || "-"}
          </Tag>
        </div>
      ),
    },
    !isEnterprise && {
      title: "申请企业",
      dataIndex: ["enterprise", "name"],
      key: "enterprise.name",
      ellipsis: true,
    },
    {
      title: "当前状态",
      dataIndex: "status",
      width: 120,
      render: (status: string, record: Application) => (
        <div className="flex flex-col gap-1">
          <Tag color={statusColorMap[status as keyof typeof statusColorMap]}>
            {statusTextMap[status as keyof typeof statusTextMap]}
          </Tag>
          {record.isLackAccepted && (
            <Tag color="cyan" className="!text-xs">
              容缺受理
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: "审批模式",
      dataIndex: ["serviceItem", "approvalMode"],
      key: "serviceItem.approvalMode",
      width: 100,
      render: (mode: string) => (
        <Tag color={mode === "parallel" ? "geekblue" : "default"}>
          {mode === "parallel" ? "并联审批" : "串联审批"}
        </Tag>
      ),
    },
    !isEnterprise && {
      title: "预警状态",
      dataIndex: "urgencyLevel",
      width: 100,
      render: (level: string, record: Application) => (
        <Space>
          {urgencyTag(level)}
          {level !== "normal" && (
            <Tooltip title={`距离截止还有${record.hoursRemaining || 0}小时`}>
              <WarningOutlined
                className={level === "red" ? "text-red-500" : "text-yellow-500"}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
    {
      title: "当前办理部门",
      dataIndex: "currentDepartment",
      width: 150,
      render: (text?: string) => text || "-",
    },
    {
      title: "承诺时限",
      dataIndex: "deadline",
      width: 160,
      render: (deadline: string, record: Application) => (
        <div>
          <div className="text-sm">{dayjs(deadline).format("YYYY-MM-DD")}</div>
          <Text
            type={
              record.hoursRemaining && record.hoursRemaining <= 24
                ? "danger"
                : "secondary"
            }
            className="text-xs"
          >
            {record.hoursRemaining !== undefined
              ? record.hoursRemaining > 0
                ? `剩余 ${record.hoursRemaining} 小时`
                : `已超时 ${Math.abs(record.hoursRemaining)} 小时`
              : "-"}
          </Text>
        </div>
      ),
    },
    {
      title: "提交时间",
      dataIndex: "submittedAt",
      width: 160,
      render: (time: string) => dayjs(time).format("YYYY-MM-DD HH:mm"),
    },
    {
      title: "操作",
      key: "actions",
      width: 100,
      render: (_: any, record: Application) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          onClick={() => navigate(`/applications/${record.id}`)}
        >
          查看
        </Button>
      ),
    },
  ].filter(Boolean) as any[];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <Title level={3} style={{ margin: 0 }}>
            {isEnterprise ? "我的申请" : "申请管理"}
          </Title>
          <Text type="secondary">
            {isEnterprise
              ? "查看您的所有办事申请及进度"
              : "管理所有企业的办事申请"}
          </Text>
        </div>
        {isEnterprise && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate("/applications/new")}
          >
            发起申请
          </Button>
        )}
      </div>

      <Card>
        <div className="flex flex-wrap gap-4 mb-4">
          <Input
            placeholder="搜索申请编号或企业名称"
            prefix={<SearchOutlined />}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            style={{ width: 250 }}
            allowClear
          />
          <Select
            placeholder="选择状态"
            value={status || undefined}
            onChange={setStatus}
            style={{ width: 150 }}
            allowClear
          >
            {Object.entries(statusTextMap).map(([value, label]) => (
              <Option key={value} value={value}>
                {label}
              </Option>
            ))}
          </Select>
          <Select
            placeholder="选择事项类型"
            value={category || undefined}
            onChange={setCategory}
            style={{ width: 180 }}
            allowClear
          >
            {serviceItems.map((item) => (
              <Option key={item.id} value={item.id}>
                {item.name}
              </Option>
            ))}
          </Select>
          <Button type="primary" icon={<SearchOutlined />} onClick={loadData}>
            搜索
          </Button>
        </div>

        <div className="flex gap-3 mb-4">
          <span className="text-gray-500 text-sm">快捷筛选：</span>
          {["pending_acceptance", "in_progress", "completed"].map((s) => (
            <Tag
              key={s}
              color={status === s ? "blue" : "default"}
              className="cursor-pointer"
              onClick={() => setStatus(status === s ? "" : s)}
            >
              {statusTextMap[s as keyof typeof statusTextMap]}
            </Tag>
          ))}
          {!isEnterprise && (
            <>
              <Tag
                color={status === "material_missing" ? "orange" : "default"}
                className="cursor-pointer"
                onClick={() =>
                  setStatus(
                    status === "material_missing" ? "" : "material_missing",
                  )
                }
              >
                材料缺失
              </Tag>
              <Tag
                color="orange"
                className="cursor-pointer"
                onClick={() => {
                  setStatus("");
                  setKeyword("");
                  setTimeout(() => {
                    const urgent = applications.filter(
                      (a) => a.urgencyLevel !== "normal",
                    );
                    setApplications(urgent);
                    setTotal(urgent.length);
                  }, 0);
                }}
              >
                预警件
              </Tag>
              <Tag
                color={isLackFilter ? "cyan" : "default"}
                className="cursor-pointer"
                onClick={() => {
                  setIsLackFilter(!isLackFilter);
                  setPage(1);
                }}
              >
                容缺受理
              </Tag>
              <Tag
                color={
                  approvalModeFilter === "parallel" ? "geekblue" : "default"
                }
                className="cursor-pointer"
                onClick={() => {
                  setApprovalModeFilter(
                    approvalModeFilter === "parallel" ? "" : "parallel",
                  );
                  setPage(1);
                }}
              >
                并联审批
              </Tag>
              <Tag
                color={
                  approvalModeFilter === "serial"
                    ? "default"
                    : approvalModeFilter === "serial"
                      ? "blue"
                      : "default"
                }
                className="cursor-pointer"
                onClick={() => {
                  setApprovalModeFilter(
                    approvalModeFilter === "serial" ? "" : "serial",
                  );
                  setPage(1);
                }}
              >
                串联审批
              </Tag>
            </>
          )}
        </div>

        <Table
          dataSource={applications}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: false,
            showTotal: (total) => `共 ${total} 条记录`,
            onChange: setPage,
          }}
          onRow={(record) => ({
            onClick: () => navigate(`/applications/${record.id}`),
            style: { cursor: "pointer" },
          })}
        />
      </Card>
    </div>
  );
}

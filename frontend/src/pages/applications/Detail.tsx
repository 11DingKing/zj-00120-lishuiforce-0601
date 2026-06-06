import { useState, useEffect } from "react";
import {
  Card,
  Descriptions,
  Tag,
  Button,
  Typography,
  App,
  Spin,
  Row,
  Col,
  Timeline,
  List,
  Modal,
  Form,
  Input,
  Select,
  Checkbox,
  Upload,
  Rate,
  Space,
  Alert,
  Tooltip,
  Divider,
  Steps,
  Radio,
  InputNumber,
} from "antd";
import {
  ArrowLeftOutlined,
  CheckOutlined,
  CloseOutlined,
  ClockCircleOutlined,
  SwapOutlined,
  SendOutlined,
  UploadOutlined,
  StarOutlined,
  WarningOutlined,
  UserOutlined,
  InboxOutlined,
} from "@ant-design/icons";
import { useNavigate, useParams } from "react-router-dom";
import dayjs from "dayjs";
import { useAuthStore } from "../../store/authStore";
import { applicationAPI } from "../../services/api";
import {
  Application,
  ApplicationLog,
  Evaluation,
  statusTextMap,
  statusColorMap,
  categoryTextMap,
  urgencyTextMap,
} from "../../types";

const { Title, Text } = Typography;
const { Option } = Select;
const { Dragger } = Upload;
const { Step } = Steps;

const departments = [
  "综合受理窗口",
  "经济发展局",
  "市场监管局",
  "自然资源局",
  "住建局",
  "税务局",
  "财政局",
  "生态环境局",
  "消防救援支队",
  "管委会办公室",
];

export default function ApplicationDetail() {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [application, setApplication] = useState<Application | null>(null);
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [actionModal, setActionModal] = useState<{
    type: string;
    visible: boolean;
  }>({ type: "", visible: false });
  const [processing, setProcessing] = useState(false);
  const [form] = Form.useForm();
  const [resubmitForm] = Form.useForm();
  const [evalForm] = Form.useForm();
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const { message } = App.useApp();

  const isEnterprise = user?.role === "enterprise";
  const isOperator = user?.role === "operator" || user?.role === "admin";

  useEffect(() => {
    if (id) {
      loadData();
    }
  }, [id]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [appData, evalData] = await Promise.all([
        applicationAPI.get(Number(id)),
        applicationAPI.getEvaluation(Number(id)),
      ]);
      setApplication(appData);
      setEvaluation(evalData);
    } catch (error) {
      message.error("加载申请详情失败");
    } finally {
      setLoading(false);
    }
  };

  const [parallelForm] = Form.useForm();
  const [countersignApproveForm] = Form.useForm();
  const [activeCountersignRecord, setActiveCountersignRecord] = useState<
    number | null
  >(null);
  const [supplementForm] = Form.useForm();

  const handleAction = async (values: any) => {
    if (!application) return;
    setProcessing(true);
    try {
      switch (actionModal.type) {
        case "accept":
          const isLack = values.acceptMode === "lack";
          const acceptData: any = {
            department: values.department,
            handlerName: values.handlerName,
            isLackAccepted: isLack,
          };
          if (isLack) {
            acceptData.lackMaterials = values.lackMaterials;
          }
          await applicationAPI.accept(application.id, acceptData);
          message.success(isLack ? "容缺受理成功" : "受理成功");
          break;
        case "rejectMaterial":
          await applicationAPI.rejectMaterial(application.id, values);
          message.success("已退回补正");
          break;
        case "resubmit":
          const submittedMaterials =
            values.materials?.map((name: string) => ({
              name,
              fileName: `${name}.pdf`,
              uploadedAt: new Date().toISOString(),
            })) || [];
          await applicationAPI.resubmitMaterial(application.id, {
            submittedMaterials,
          });
          message.success("材料已重新提交");
          break;
        case "supplementLack":
          const materialNames = values.materials || [];
          for (let i = 0; i < materialNames.length; i++) {
            const name = materialNames[i];
            await applicationAPI.supplementLackMaterial(application.id, {
              materialName: name,
              fileName: `${name}.pdf`,
            });
          }
          message.success(`已补交 ${materialNames.length} 份材料`);
          break;
        case "transfer":
          await applicationAPI.transfer(application.id, values);
          message.success("流转成功");
          break;
        case "parallelCountersign":
          const departments =
            values.departments?.map((d: string) => ({
              department: d,
              handlerName: values.handlerName,
            })) || [];
          await applicationAPI.startParallelCountersign(application.id, {
            departments,
            deadlineDays: values.deadlineDays,
            remark: values.remark,
          });
          message.success("并联会签已发起");
          break;
        case "countersignApprove":
          if (activeCountersignRecord !== null) {
            const approved = values.result === "approved";
            await applicationAPI.approveParallelCountersign(
              application.id,
              activeCountersignRecord,
              { approved, opinion: values.opinion },
            );
            message.success(approved ? "会签同意" : "会签驳回");
          }
          break;
        case "approveStep":
          await applicationAPI.approveStep(application.id, values);
          message.success("审核通过");
          break;
        case "complete":
          await applicationAPI.complete(application.id, values);
          message.success("办结成功");
          break;
        case "reject":
          await applicationAPI.reject(application.id, values);
          message.success("已驳回");
          break;
        case "evaluate":
          await applicationAPI.evaluate(application.id, values);
          message.success("评价成功");
          break;
      }
      setActionModal({ type: "", visible: false });
      setActiveCountersignRecord(null);
      loadData();
    } catch (error: any) {
      message.error(error.response?.data?.message || "操作失败");
    } finally {
      setProcessing(false);
    }
  };

  const openModal = (type: string, recordId?: number) => {
    form.resetFields();
    parallelForm.resetFields();
    countersignApproveForm.resetFields();
    supplementForm.resetFields();
    if (recordId !== undefined) {
      setActiveCountersignRecord(recordId);
    }
    setActionModal({ type, visible: true });
  };

  const urgencyStyle = (level: string) => {
    const color =
      level === "red" ? "#ff4d4f" : level === "yellow" ? "#faad14" : "#1890ff";
    return { color, fontWeight: "bold" as const };
  };

  const timelineIcon = (action: string) => {
    const iconMap: Record<string, any> = {
      submit: <SendOutlined />,
      accept: <CheckOutlined />,
      lack_accept: <CheckOutlined />,
      material_missing: <WarningOutlined />,
      material_resubmit: <UploadOutlined />,
      lack_supplement: <UploadOutlined />,
      transfer: <SwapOutlined />,
      parallel_countersign_start: <SwapOutlined />,
      countersign: <SwapOutlined />,
      countersign_approve: <CheckOutlined />,
      countersign_reject: <CloseOutlined />,
      approve: <CheckOutlined />,
      complete: <CheckOutlined />,
      reject: <CloseOutlined />,
      evaluate: <StarOutlined />,
      lack_timeout: <WarningOutlined />,
    };
    return iconMap[action] || <ClockCircleOutlined />;
  };

  const timelineColor = (action: string) => {
    if (
      [
        "complete",
        "approve",
        "accept",
        "lack_accept",
        "countersign_approve",
      ].includes(action)
    )
      return "green";
    if (
      [
        "reject",
        "material_missing",
        "countersign_reject",
        "lack_timeout",
      ].includes(action)
    )
      return "red";
    if (
      [
        "transfer",
        "countersign",
        "parallel_countersign_start",
        "lack_supplement",
      ].includes(action)
    )
      return "blue";
    return "gray";
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Spin size="large" />
      </div>
    );
  }

  if (!application) {
    return <div>申请不存在</div>;
  }

  return (
    <div>
      <div className="mb-6">
        <Button
          type="text"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate("/applications")}
          style={{ marginBottom: 8 }}
        >
          返回列表
        </Button>
        <div className="flex items-center justify-between">
          <div>
            <Title level={3} style={{ margin: 0 }}>
              申请详情
              <Tag color="blue" className="ml-3">
                {application.applicationNo}
              </Tag>
            </Title>
            <Text type="secondary">{application.serviceItem?.name}</Text>
          </div>
          <Space>
            {isOperator &&
              [
                "pending_acceptance",
                "material_missing",
                "lack_accepted",
              ].includes(application.status) && (
                <Button
                  type="primary"
                  icon={<CheckOutlined />}
                  onClick={() => openModal("accept")}
                >
                  受理
                </Button>
              )}
            {isOperator && application.status === "pending_acceptance" && (
              <Button
                danger
                icon={<CloseOutlined />}
                onClick={() => openModal("rejectMaterial")}
              >
                退回补正
              </Button>
            )}
            {isEnterprise && application.status === "material_missing" && (
              <Button
                type="primary"
                icon={<UploadOutlined />}
                onClick={() => openModal("resubmit")}
              >
                补正材料
              </Button>
            )}
            {isEnterprise && application.status === "lack_accepted" && (
              <Button
                type="primary"
                icon={<UploadOutlined />}
                onClick={() => openModal("supplementLack")}
              >
                补交容缺材料
              </Button>
            )}
            {isOperator &&
              [
                "in_progress",
                "department_review",
                "countersign",
                "lack_accepted",
              ].includes(application.status) && (
                <>
                  <Button
                    icon={<SwapOutlined />}
                    onClick={() => openModal("transfer")}
                  >
                    流转/串联会签
                  </Button>
                  <Button
                    type="dashed"
                    icon={<SwapOutlined />}
                    onClick={() => openModal("parallelCountersign")}
                  >
                    发起并联会签
                  </Button>
                  {["department_review", "countersign"].includes(
                    application.status,
                  ) && (
                    <Button
                      type="primary"
                      icon={<CheckOutlined />}
                      onClick={() => openModal("approveStep")}
                    >
                      部门审核通过
                    </Button>
                  )}
                </>
              )}
            {isOperator && application.status === "parallel_countersign" && (
              <Space.Compact>
                {application.countersignRecords
                  ?.filter((r) => r.status === "pending")
                  .map((record) => (
                    <Button
                      key={record.id}
                      type={record.isUrgent ? "primary" : "dashed"}
                      danger={record.hasTimeout}
                      onClick={() => openModal("countersignApprove", record.id)}
                    >
                      {record.department}会签
                      {record.isUrgent && !record.hasTimeout && " (催办)"}
                      {record.hasTimeout && " (超时)"}
                    </Button>
                  ))}
              </Space.Compact>
            )}
            {isOperator &&
              [
                "in_progress",
                "department_review",
                "countersign",
                "lack_accepted",
                "parallel_countersign",
              ].includes(application.status) && (
                <>
                  <Button
                    type="primary"
                    ghost
                    icon={<CheckOutlined />}
                    onClick={() => openModal("complete")}
                  >
                    办结
                  </Button>
                  <Button
                    danger
                    icon={<CloseOutlined />}
                    onClick={() => openModal("reject")}
                  >
                    驳回
                  </Button>
                </>
              )}
            {isEnterprise && application.status === "lack_accepted" && (
              <Button
                type="primary"
                icon={<UploadOutlined />}
                onClick={() => openModal("supplementLack")}
              >
                补交容缺材料
              </Button>
            )}
            {isEnterprise &&
              application.status === "completed" &&
              !evaluation && (
                <Button
                  type="primary"
                  icon={<StarOutlined />}
                  onClick={() => openModal("evaluate")}
                >
                  评价服务
                </Button>
              )}
          </Space>
        </div>
      </div>

      {application.urgencyLevel !== "normal" && (
        <Alert
          message={
            application.urgencyLevel === "red"
              ? "该事项已超时！"
              : "该事项临近超时，请尽快办理！"
          }
          type={application.urgencyLevel === "red" ? "error" : "warning"}
          showIcon
          className="mb-4"
        />
      )}

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card title="基本信息" className="mb-4">
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="事项名称" span={2}>
                {application.serviceItem?.name}
              </Descriptions.Item>
              <Descriptions.Item label="事项类型">
                <Tag color="blue">
                  {categoryTextMap[application.serviceItem?.category] || "-"}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="事项编码">
                <span className="font-mono">
                  {application.serviceItem?.code}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="申请企业">
                {application.enterprise?.name}
              </Descriptions.Item>
              <Descriptions.Item label="申请人">
                {application.applicant?.name}
              </Descriptions.Item>
              <Descriptions.Item label="当前状态">
                <Tag color={statusColorMap[application.status]}>
                  {statusTextMap[application.status]}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="预警状态">
                <span style={urgencyStyle(application.urgencyLevel)}>
                  {urgencyTextMap[application.urgencyLevel]}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="审批模式">
                <Tag
                  color={
                    application.serviceItem?.approvalMode === "parallel"
                      ? "geekblue"
                      : "default"
                  }
                >
                  {application.serviceItem?.approvalMode === "parallel"
                    ? "并联审批"
                    : "串联审批"}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="容缺受理">
                {application.isLackAccepted ? (
                  <Tag
                    color={application.lackSupplementOverdue ? "red" : "cyan"}
                  >
                    {application.lackSupplementOverdue
                      ? "容缺已超时"
                      : "容缺受理中"}
                  </Tag>
                ) : (
                  <Tag color="default">普通受理</Tag>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="当前办理部门">
                {application.currentDepartment || "-"}
              </Descriptions.Item>
              <Descriptions.Item label="当前经办人">
                {application.currentHandlerName || "-"}
              </Descriptions.Item>
              <Descriptions.Item label="提交时间">
                {dayjs(application.submittedAt).format("YYYY-MM-DD HH:mm")}
              </Descriptions.Item>
              <Descriptions.Item label="受理时间">
                {application.acceptedAt
                  ? dayjs(application.acceptedAt).format("YYYY-MM-DD HH:mm")
                  : "-"}
              </Descriptions.Item>
              <Descriptions.Item label="承诺截止">
                <Text
                  type={
                    application.hoursRemaining &&
                    application.hoursRemaining <= 24
                      ? "danger"
                      : undefined
                  }
                >
                  {dayjs(application.deadline).format("YYYY-MM-DD HH:mm")}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="剩余时间">
                <Text
                  type={
                    application.hoursRemaining &&
                    application.hoursRemaining <= 24
                      ? "danger"
                      : "secondary"
                  }
                >
                  {application.hoursRemaining !== undefined
                    ? application.hoursRemaining > 0
                      ? `${application.hoursRemaining} 小时`
                      : `已超时 ${Math.abs(application.hoursRemaining)} 小时`
                    : "-"}
                </Text>
              </Descriptions.Item>
              {application.completedAt && (
                <>
                  <Descriptions.Item label="办结时间">
                    {dayjs(application.completedAt).format("YYYY-MM-DD HH:mm")}
                  </Descriptions.Item>
                  <Descriptions.Item label="实际用时">
                    {application.actualDurationHours} 小时
                    {application.actualDurationHours &&
                      application.actualDurationHours <= 24 && (
                        <Tag color="green" className="ml-2">
                          一日办结
                        </Tag>
                      )}
                  </Descriptions.Item>
                </>
              )}
              {application.rejectReason && (
                <Descriptions.Item label="驳回原因" span={2}>
                  <Text type="danger">{application.rejectReason}</Text>
                </Descriptions.Item>
              )}
            </Descriptions>
          </Card>

          <Card title="办理流程" className="mb-4">
            {application.logs && application.logs.length > 0 ? (
              <Timeline
                items={application.logs.map((log: ApplicationLog) => ({
                  color: timelineColor(log.action),
                  dot: timelineIcon(log.action),
                  children: (
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{log.status}</span>
                        <Tag color={timelineColor(log.action)}>
                          {log.action === "submit"
                            ? "提交"
                            : log.action === "accept"
                              ? "受理"
                              : log.action === "lack_accept"
                                ? "容缺受理"
                                : log.action === "material_missing"
                                  ? "材料退回"
                                  : log.action === "material_resubmit"
                                    ? "补正提交"
                                    : log.action === "lack_supplement"
                                      ? "补交材料"
                                      : log.action === "transfer"
                                        ? "流转"
                                        : log.action ===
                                            "parallel_countersign_start"
                                          ? "并联会签发起"
                                          : log.action === "countersign"
                                            ? "会签"
                                            : log.action ===
                                                "countersign_approve"
                                              ? "会签通过"
                                              : log.action ===
                                                  "countersign_reject"
                                                ? "会签驳回"
                                                : log.action === "approve"
                                                  ? "审核"
                                                  : log.action === "complete"
                                                    ? "办结"
                                                    : log.action === "reject"
                                                      ? "驳回"
                                                      : log.action ===
                                                          "evaluate"
                                                        ? "评价"
                                                        : log.action ===
                                                            "lack_timeout"
                                                          ? "容缺超时"
                                                          : "操作"}
                        </Tag>
                      </div>
                      {log.operatorName && (
                        <div className="text-sm text-gray-500">
                          <UserOutlined /> {log.operatorName}
                          {log.fromDepartment && ` · ${log.fromDepartment}`}
                          {log.toDepartment && ` → ${log.toDepartment}`}
                        </div>
                      )}
                      {log.remark && (
                        <div className="text-sm mt-1">{log.remark}</div>
                      )}
                      <div className="text-xs text-gray-400 mt-1">
                        {dayjs(log.createdAt).format("YYYY-MM-DD HH:mm:ss")}
                      </div>
                    </div>
                  ),
                }))}
              />
            ) : (
              <div className="text-center text-gray-400 py-8">暂无流程记录</div>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card title="材料清单" className="mb-4">
            {application.serviceItem?.materials?.map((material, index) => {
              const isSubmitted = application.submittedMaterials?.some(
                (m) => m.name === material.name,
              );
              const isMissing = application.missingMaterials?.includes(
                material.name,
              );
              const isLackMaterial = application.lackMaterials?.find(
                (m) => m.name === material.name,
              );
              return (
                <div
                  key={index}
                  className="flex items-start justify-between py-2 border-b last:border-b-0"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span>{material.name}</span>
                      {material.required && (
                        <span className="text-red-500">*</span>
                      )}
                      {material.canLack && (
                        <Tag color="cyan" className="!text-xs !py-0 !px-1">
                          可容缺
                        </Tag>
                      )}
                    </div>
                    {material.description && (
                      <div className="text-xs text-gray-400 mt-1">
                        {material.description}
                      </div>
                    )}
                    {isLackMaterial && (
                      <div className="text-xs mt-1">
                        <span
                          className={
                            isLackMaterial.supplemented
                              ? "text-green-600"
                              : "text-orange-600"
                          }
                        >
                          {isLackMaterial.supplemented
                            ? `已补交（${dayjs(isLackMaterial.supplementedAt).format("MM/DD HH:mm")}）`
                            : `需补交，截止：${dayjs(isLackMaterial.deadline).format("MM/DD")}`}
                        </span>
                      </div>
                    )}
                  </div>
                  <div>
                    {isMissing ? (
                      <Tag color="red">需补正</Tag>
                    ) : isLackMaterial ? (
                      isLackMaterial.supplemented ? (
                        <Tag color="green">已补交</Tag>
                      ) : (
                        <Tag color="orange">待补交</Tag>
                      )
                    ) : isSubmitted ? (
                      <Tag color="green">已提交</Tag>
                    ) : (
                      <Tag color="default">未提交</Tag>
                    )}
                  </div>
                </div>
              );
            })}
          </Card>

          {application.isLackAccepted && application.lackSupplementDeadline && (
            <Alert
              message={
                <span>
                  容缺材料补交期限：
                  <Text
                    type={
                      application.lackSupplementOverdue ? "danger" : "warning"
                    }
                    strong
                  >
                    {dayjs(application.lackSupplementDeadline).format(
                      "YYYY-MM-DD HH:mm",
                    )}
                  </Text>
                </span>
              }
              description={
                application.lackSupplementOverdue
                  ? "容缺材料已超时，请尽快联系受理窗口！"
                  : `请在截止日期前完成材料补交，超时将自动退件。`
              }
              type={application.lackSupplementOverdue ? "error" : "warning"}
              showIcon
              className="mb-4"
            />
          )}

          {application.countersignRecords &&
            application.countersignRecords.length > 0 && (
              <Card title="并联会签状态" className="mb-4">
                {application.countersignRecords.map((record) => {
                  const statusColor: Record<string, string> = {
                    pending: record.hasTimeout
                      ? "red"
                      : record.isUrgent
                        ? "orange"
                        : "blue",
                    approved: "green",
                    rejected: "red",
                    timeout: "red",
                  };
                  const statusText: Record<string, string> = {
                    pending: record.hasTimeout
                      ? "已超时"
                      : record.isUrgent
                        ? "催办中"
                        : "待会签",
                    approved: "已同意",
                    rejected: "已驳回",
                    timeout: "已超时",
                  };
                  return (
                    <div
                      key={record.id}
                      className="flex items-start justify-between py-2 border-b last:border-b-0"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">
                            {record.department}
                          </span>
                          {record.handlerName && (
                            <span className="text-xs text-gray-500">
                              · {record.handlerName}
                            </span>
                          )}
                        </div>
                        {record.opinion && (
                          <div className="text-xs text-gray-500 mt-1">
                            意见：{record.opinion}
                          </div>
                        )}
                        {record.deadline && record.status === "pending" && (
                          <div className="text-xs text-gray-400 mt-1">
                            会签截止：
                            {dayjs(record.deadline).format("MM/DD HH:mm")}
                          </div>
                        )}
                        {record.handledAt && (
                          <div className="text-xs text-gray-400 mt-1">
                            处理时间：
                            {dayjs(record.handledAt).format("MM/DD HH:mm")}
                          </div>
                        )}
                      </div>
                      <Tag color={statusColor[record.status]}>
                        {statusText[record.status]}
                      </Tag>
                    </div>
                  );
                })}
              </Card>
            )}

          {application.missingMaterials &&
            application.missingMaterials.length > 0 && (
              <Alert
                message="需要补正的材料"
                description={
                  <ul className="mb-0">
                    {application.missingMaterials.map((m, i) => (
                      <li key={i} className="text-red-600">
                        {m}
                      </li>
                    ))}
                  </ul>
                }
                type="warning"
                showIcon
                className="mb-4"
              />
            )}

          {evaluation && (
            <Card title="服务评价">
              <div className="text-center mb-4">
                <Rate
                  disabled
                  value={evaluation.overallRating}
                  className="text-xl"
                />
                <div className="text-2xl font-bold mt-2">
                  {evaluation.overallRating.toFixed(1)}
                </div>
              </div>
              <Divider className="my-3" />
              <div className="space-y-2 text-sm">
                {evaluation.efficiencyRating && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">办事效率</span>
                    <Rate disabled value={evaluation.efficiencyRating} />
                  </div>
                )}
                {evaluation.attitudeRating && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">服务态度</span>
                    <Rate disabled value={evaluation.attitudeRating} />
                  </div>
                )}
                {evaluation.materialRating && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">材料便捷度</span>
                    <Rate disabled value={evaluation.materialRating} />
                  </div>
                )}
              </div>
              {evaluation.comment && (
                <>
                  <Divider className="my-3" />
                  <div className="text-sm text-gray-600">
                    {evaluation.comment}
                  </div>
                </>
              )}
              {evaluation.tags && evaluation.tags.length > 0 && (
                <div className="mt-3">
                  {evaluation.tags.map((tag, i) => (
                    <Tag key={i} color="blue">
                      {tag}
                    </Tag>
                  ))}
                </div>
              )}
              <div className="text-xs text-gray-400 mt-3 text-right">
                评价于 {dayjs(evaluation.createdAt).format("YYYY-MM-DD HH:mm")}
              </div>
            </Card>
          )}

          <Card title="服务保障" className="mt-4">
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2">
                <ClockCircleOutlined className="text-blue-500" />
                <span>
                  承诺办结：{application.serviceItem?.promiseDays}个工作日
                </span>
              </div>
              <div className="flex items-center gap-2">
                <StarOutlined className="text-yellow-500" />
                <span>满意度保障，不满意可投诉</span>
              </div>
              <div className="flex items-center gap-2">
                <WarningOutlined className="text-orange-500" />
                <span>超时自动预警，全程跟踪督办</span>
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      <Modal
        title="受理申请"
        open={actionModal.visible && actionModal.type === "accept"}
        onOk={() => form.submit()}
        onCancel={() => setActionModal({ type: "", visible: false })}
        confirmLoading={processing}
        width={520}
      >
        <Form form={form} layout="vertical" onFinish={handleAction}>
          <Form.Item name="acceptMode" label="受理方式" initialValue="normal">
            <Radio.Group>
              <Radio value="normal">正常受理</Radio>
              <Radio value="lack">容缺受理</Radio>
            </Radio.Group>
          </Form.Item>
          <Form.Item
            noStyle
            shouldUpdate={(prev, cur) => prev.acceptMode !== cur.acceptMode}
          >
            {({ getFieldValue }) =>
              getFieldValue("acceptMode") === "lack" && (
                <Form.Item
                  name="lackMaterials"
                  label="容缺材料"
                  rules={[{ required: true, message: "请选择容缺受理的材料" }]}
                >
                  <Checkbox.Group>
                    <div className="space-y-2">
                      {application.serviceItem?.materials
                        ?.filter((m) => m.canLack)
                        .map((m, i) => (
                          <div key={i}>
                            <Checkbox value={m.name}>{m.name}</Checkbox>
                          </div>
                        ))}
                      {application.serviceItem?.materials?.filter(
                        (m) => m.canLack,
                      ).length === 0 && (
                        <div className="text-gray-500 text-sm">
                          该事项未配置可容缺材料
                        </div>
                      )}
                    </div>
                  </Checkbox.Group>
                </Form.Item>
              )
            }
          </Form.Item>
          <Form.Item
            name="department"
            label="转交部门"
            initialValue="经济发展局"
            rules={[{ required: true, message: "请选择转交部门" }]}
          >
            <Select>
              {departments.map((d) => (
                <Option key={d} value={d}>
                  {d}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            name="handlerName"
            label="经办人"
            initialValue={user?.name}
            rules={[{ required: true, message: "请输入经办人" }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={3} placeholder="请输入备注信息（可选）" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="退回补正材料"
        open={actionModal.visible && actionModal.type === "rejectMaterial"}
        onOk={() => form.submit()}
        onCancel={() => setActionModal({ type: "", visible: false })}
        confirmLoading={processing}
        width={500}
      >
        <Form form={form} layout="vertical" onFinish={handleAction}>
          <Form.Item
            name="missingMaterials"
            label="缺失材料"
            rules={[{ required: true, message: "请选择缺失的材料" }]}
          >
            <Checkbox.Group>
              <div className="space-y-2">
                {application.serviceItem?.materials?.map((m, i) => (
                  <div key={i}>
                    <Checkbox value={m.name}>{m.name}</Checkbox>
                  </div>
                ))}
              </div>
            </Checkbox.Group>
          </Form.Item>
          <Form.Item
            name="remark"
            label="退回说明"
            rules={[{ required: true, message: "请输入退回说明" }]}
          >
            <Input.TextArea rows={3} placeholder="请详细说明需要补正的内容" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="补正材料"
        open={actionModal.visible && actionModal.type === "resubmit"}
        onOk={() => resubmitForm.submit()}
        onCancel={() => setActionModal({ type: "", visible: false })}
        confirmLoading={processing}
        width={500}
      >
        <Form form={resubmitForm} layout="vertical" onFinish={handleAction}>
          <Form.Item
            name="materials"
            label="已补正材料"
            rules={[{ required: true, message: "请选择已补正的材料" }]}
          >
            <Checkbox.Group>
              <div className="space-y-2">
                {application.missingMaterials?.map((m, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <Checkbox value={m}>{m}</Checkbox>
                    <Tag color="red">需补正</Tag>
                  </div>
                ))}
              </div>
            </Checkbox.Group>
          </Form.Item>
          <div className="mb-4">
            <Dragger multiple={false} beforeUpload={() => false} maxCount={1}>
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">上传补正材料</p>
              <p className="ant-upload-hint">支持 PDF、Word、图片格式</p>
            </Dragger>
          </div>
        </Form>
      </Modal>

      <Modal
        title="流转/会签"
        open={actionModal.visible && actionModal.type === "transfer"}
        onOk={() => form.submit()}
        onCancel={() => setActionModal({ type: "", visible: false })}
        confirmLoading={processing}
        width={500}
      >
        <Form form={form} layout="vertical" onFinish={handleAction}>
          <Form.Item
            name="toDepartment"
            label="目标部门"
            rules={[{ required: true, message: "请选择目标部门" }]}
          >
            <Select>
              {departments.map((d) => (
                <Option key={d} value={d}>
                  {d}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            name="handlerName"
            label="经办人"
            rules={[{ required: true, message: "请输入经办人" }]}
          >
            <Input placeholder="请输入经办人姓名" />
          </Form.Item>
          <Form.Item
            name="isCountersign"
            label="会签方式"
            valuePropName="checked"
            initialValue={false}
          >
            <Checkbox>发起多部门会签</Checkbox>
          </Form.Item>
          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={3} placeholder="请输入备注信息" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="审核通过"
        open={actionModal.visible && actionModal.type === "approveStep"}
        onOk={() => form.submit()}
        onCancel={() => setActionModal({ type: "", visible: false })}
        confirmLoading={processing}
      >
        <Form form={form} layout="vertical" onFinish={handleAction}>
          <Form.Item name="remark" label="审核意见">
            <Input.TextArea rows={3} placeholder="请输入审核意见（可选）" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="办结申请"
        open={actionModal.visible && actionModal.type === "complete"}
        onOk={() => form.submit()}
        onCancel={() => setActionModal({ type: "", visible: false })}
        confirmLoading={processing}
      >
        <p>确认办结该申请？办结后企业可以进行服务评价。</p>
        <Form form={form} layout="vertical" onFinish={handleAction}>
          <Form.Item name="remark" label="办结说明">
            <Input.TextArea rows={3} placeholder="请输入办结说明（可选）" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="驳回申请"
        open={actionModal.visible && actionModal.type === "reject"}
        onOk={() => form.submit()}
        onCancel={() => setActionModal({ type: "", visible: false })}
        confirmLoading={processing}
        okButtonProps={{ danger: true }}
      >
        <p className="text-red-500 mb-4">
          驳回后该申请将终止，企业需要重新发起申请。请谨慎操作。
        </p>
        <Form form={form} layout="vertical" onFinish={handleAction}>
          <Form.Item
            name="rejectReason"
            label="驳回原因"
            rules={[{ required: true, message: "请输入驳回原因" }]}
          >
            <Input.TextArea rows={4} placeholder="请详细说明驳回原因" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="服务评价"
        open={actionModal.visible && actionModal.type === "evaluate"}
        onOk={() => evalForm.submit()}
        onCancel={() => setActionModal({ type: "", visible: false })}
        confirmLoading={processing}
        width={500}
      >
        <Form form={evalForm} layout="vertical" onFinish={handleAction}>
          <Form.Item
            name="overallRating"
            label="总体评价"
            rules={[{ required: true, message: "请给出总体评价" }]}
          >
            <Rate className="text-xl" />
          </Form.Item>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="efficiencyRating" label="办事效率">
                <Rate />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="attitudeRating" label="服务态度">
                <Rate />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="materialRating" label="材料便捷度">
                <Rate />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="tags" label="标签评价">
            <Checkbox.Group>
              <Space wrap>
                <Checkbox value="一日办结">一日办结</Checkbox>
                <Checkbox value="服务热情">服务热情</Checkbox>
                <Checkbox value="流程简便">流程简便</Checkbox>
                <Checkbox value="材料简化">材料简化</Checkbox>
                <Checkbox value="指导专业">指导专业</Checkbox>
              </Space>
            </Checkbox.Group>
          </Form.Item>
          <Form.Item name="comment" label="意见建议">
            <Input.TextArea rows={4} placeholder="请留下您的宝贵意见..." />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="补交容缺材料"
        open={actionModal.visible && actionModal.type === "supplementLack"}
        onOk={() => supplementForm.submit()}
        onCancel={() => setActionModal({ type: "", visible: false })}
        confirmLoading={processing}
        width={500}
      >
        <Form form={supplementForm} layout="vertical" onFinish={handleAction}>
          <Form.Item
            name="materials"
            label="已补交材料"
            rules={[{ required: true, message: "请选择已补交的材料" }]}
          >
            <Checkbox.Group>
              <div className="space-y-2">
                {application.lackMaterials
                  ?.filter((m) => !m.supplemented)
                  .map((m, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <Checkbox value={m.name}>{m.name}</Checkbox>
                      <span className="text-xs text-gray-400">
                        截止：{dayjs(m.deadline).format("MM/DD")}
                      </span>
                    </div>
                  ))}
              </div>
            </Checkbox.Group>
          </Form.Item>
          <div className="mb-4">
            <Dragger multiple={false} beforeUpload={() => false} maxCount={1}>
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">上传补交材料</p>
              <p className="ant-upload-hint">支持 PDF、Word、图片格式</p>
            </Dragger>
          </div>
        </Form>
      </Modal>

      <Modal
        title="发起并联会签"
        open={actionModal.visible && actionModal.type === "parallelCountersign"}
        onOk={() => parallelForm.submit()}
        onCancel={() => setActionModal({ type: "", visible: false })}
        confirmLoading={processing}
        width={520}
      >
        <Form form={parallelForm} layout="vertical" onFinish={handleAction}>
          <Form.Item
            name="departments"
            label="协办部门（可多选）"
            rules={[{ required: true, message: "请选择协办部门" }]}
          >
            <Select mode="multiple" placeholder="请选择协办部门">
              {departments.map((d) => (
                <Option key={d} value={d}>
                  {d}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            name="deadlineDays"
            label="会签时限（天）"
            initialValue={3}
            rules={[{ required: true, message: "请输入会签时限" }]}
          >
            <InputNumber min={1} max={30} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item name="remark" label="会签说明">
            <Input.TextArea rows={3} placeholder="请输入会签说明（可选）" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="会签审批"
        open={actionModal.visible && actionModal.type === "countersignApprove"}
        onOk={() => countersignApproveForm.submit()}
        onCancel={() => setActionModal({ type: "", visible: false })}
        confirmLoading={processing}
        width={500}
      >
        <Form
          form={countersignApproveForm}
          layout="vertical"
          onFinish={handleAction}
        >
          <Form.Item
            name="result"
            label="审批意见"
            initialValue="approved"
            rules={[{ required: true, message: "请选择审批意见" }]}
          >
            <Radio.Group>
              <Radio value="approved">同意</Radio>
              <Radio value="rejected">驳回</Radio>
            </Radio.Group>
          </Form.Item>
          <Form.Item
            name="opinion"
            label="会签意见"
            rules={[{ required: true, message: "请输入会签意见" }]}
          >
            <Input.TextArea rows={4} placeholder="请详细说明会签意见" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

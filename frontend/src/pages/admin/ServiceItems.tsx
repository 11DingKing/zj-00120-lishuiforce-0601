import { useState, useEffect } from "react";
import {
  Card,
  Table,
  Button,
  Typography,
  App,
  Spin,
  Tag,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Switch,
  Space,
  Popconfirm,
  List,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  FileTextOutlined,
  ClockCircleOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { useAuthStore } from "../../store/authStore";
import { serviceItemAPI } from "../../services/api";
import { ServiceItem, categoryTextMap } from "../../types";

const { Title, Text } = Typography;
const { Option } = Select;
const { TextArea } = Input;

interface MaterialForm {
  name: string;
  required: boolean;
  canLack?: boolean;
  description?: string;
}

export default function ServiceItems() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<ServiceItem[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<ServiceItem | null>(null);
  const [form] = Form.useForm();
  const [materials, setMaterials] = useState<MaterialForm[]>([]);
  const user = useAuthStore((state) => state.user);
  const { message } = App.useApp();

  const isAdmin = user?.role === "admin";

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await serviceItemAPI.list();
      setItems(data);
    } catch (error) {
      message.error("加载服务事项失败");
    } finally {
      setLoading(false);
    }
  };

  const openModal = (item?: ServiceItem) => {
    setEditingItem(item || null);
    if (item) {
      form.setFieldsValue({
        ...item,
        materials: undefined,
      });
      setMaterials((item.materials as MaterialForm[]) || []);
    } else {
      form.resetFields();
      setMaterials([]);
    }
    setModalVisible(true);
  };

  const handleSubmit = async (values: any) => {
    try {
      if (editingItem) {
        await serviceItemAPI.update(editingItem.id, { ...values, materials });
        message.success("更新成功");
      } else {
        await serviceItemAPI.create({ ...values, materials });
        message.success("创建成功");
      }
      setModalVisible(false);
      loadData();
    } catch (error: any) {
      message.error(error.response?.data?.message || "操作失败");
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await serviceItemAPI.delete(id);
      message.success("删除成功");
      loadData();
    } catch (error) {
      message.error("删除失败");
    }
  };

  const addMaterial = () => {
    setMaterials([...materials, { name: "", required: true }]);
  };

  const removeMaterial = (index: number) => {
    setMaterials(materials.filter((_, i) => i !== index));
  };

  const updateMaterial = (
    index: number,
    field: keyof MaterialForm,
    value: any,
  ) => {
    const newMaterials = [...materials];
    newMaterials[index] = { ...newMaterials[index], [field]: value };
    setMaterials(newMaterials);
  };

  const columns = [
    {
      title: "事项编码",
      dataIndex: "code",
      width: 120,
      render: (text: string) => (
        <span className="font-mono text-sm">{text}</span>
      ),
    },
    {
      title: "事项名称",
      dataIndex: "name",
      ellipsis: true,
    },
    {
      title: "事项类型",
      dataIndex: "category",
      width: 120,
      render: (cat: string) => (
        <Tag color="blue">{categoryTextMap[cat] || cat}</Tag>
      ),
    },
    {
      title: "承诺时限",
      dataIndex: "promiseDays",
      width: 100,
      render: (days: number) => (
        <span className="flex items-center gap-1">
          <ClockCircleOutlined />
          {days}个工作日
        </span>
      ),
    },
    {
      title: "审批模式",
      dataIndex: "approvalMode",
      width: 100,
      render: (mode: string) => (
        <Tag color={mode === "parallel" ? "geekblue" : "default"}>
          {mode === "parallel" ? "并联审批" : "串联审批"}
        </Tag>
      ),
    },
    {
      title: "容缺补正期",
      dataIndex: "lackSupplementDays",
      width: 100,
      render: (days: number) => `${days || 3}个工作日`,
    },
    {
      title: "材料数",
      dataIndex: "materials",
      width: 80,
      render: (m: any[]) => m?.length || 0,
    },
    {
      title: "状态",
      dataIndex: "enabled",
      width: 80,
      render: (enabled: boolean) => (
        <Tag color={enabled ? "green" : "default"}>
          {enabled ? "启用" : "禁用"}
        </Tag>
      ),
    },
    {
      title: "更新时间",
      dataIndex: "updatedAt",
      width: 160,
      render: (time: string) => dayjs(time).format("YYYY-MM-DD HH:mm"),
    },
    isAdmin && {
      title: "操作",
      key: "actions",
      width: 160,
      render: (_: any, record: ServiceItem) => (
        <Space>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => openModal(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确认删除"
            description="删除后该事项将不再显示，已提交的申请不受影响"
            onConfirm={() => handleDelete(record.id)}
            okText="确认"
            cancelText="取消"
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ].filter(Boolean) as any[];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <Title level={3} style={{ margin: 0 }}>
            服务事项管理
          </Title>
          <Text type="secondary">配置办事事项、材料清单和办理流程</Text>
        </div>
        {isAdmin && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => openModal()}
          >
            新增事项
          </Button>
        )}
      </div>

      <Card>
        <Table
          dataSource={items}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 10,
            showTotal: (total) => `共 ${total} 条记录`,
          }}
        />
      </Card>

      <Modal
        title={editingItem ? "编辑服务事项" : "新增服务事项"}
        open={modalVisible}
        onOk={() => form.submit()}
        onCancel={() => setModalVisible(false)}
        width={700}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={{
            enabled: true,
            promiseDays: 1,
            approvalMode: "serial",
            lackSupplementDays: 3,
          }}
        >
          <div className="grid grid-cols-2 gap-4">
            <Form.Item
              name="code"
              label="事项编码"
              rules={[{ required: true, message: "请输入事项编码" }]}
            >
              <Input placeholder="如：KQYS-001" />
            </Form.Item>
            <Form.Item
              name="category"
              label="事项类型"
              rules={[{ required: true, message: "请选择事项类型" }]}
            >
              <Select>
                <Option value="cross_province_migration">跨省迁移</Option>
                <Option value="completion_acceptance">竣工验收</Option>
                <Option value="subsidy_application">补贴申领</Option>
                <Option value="land_approval">用地审批</Option>
              </Select>
            </Form.Item>
          </div>

          <Form.Item
            name="name"
            label="事项名称"
            rules={[{ required: true, message: "请输入事项名称" }]}
          >
            <Input placeholder="如：企业跨省迁移" />
          </Form.Item>

          <Form.Item
            name="description"
            label="事项描述"
            rules={[{ required: true, message: "请输入事项描述" }]}
          >
            <TextArea rows={3} placeholder="简要描述该事项的办理内容和特点" />
          </Form.Item>

          <div className="grid grid-cols-2 gap-4">
            <Form.Item
              name="promiseDays"
              label="承诺办结时限（工作日）"
              rules={[{ required: true, message: "请输入承诺时限" }]}
            >
              <InputNumber min={1} max={30} className="w-full" />
            </Form.Item>
            <Form.Item
              name="lackSupplementDays"
              label="容缺材料补正期（工作日）"
              rules={[{ required: true, message: "请输入补正期" }]}
            >
              <InputNumber min={1} max={15} className="w-full" />
            </Form.Item>
            <Form.Item
              name="approvalMode"
              label="审批模式"
              rules={[{ required: true, message: "请选择审批模式" }]}
            >
              <Select>
                <Option value="serial">串联审批（逐个部门依次办理）</Option>
                <Option value="parallel">并联审批（多部门同时会签）</Option>
              </Select>
            </Form.Item>
            <Form.Item name="enabled" label="状态" valuePropName="checked">
              <Switch checkedChildren="启用" unCheckedChildren="禁用" />
            </Form.Item>
          </div>

          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="font-medium">材料清单</span>
              <Button
                type="dashed"
                size="small"
                icon={<PlusOutlined />}
                onClick={addMaterial}
              >
                添加材料
              </Button>
            </div>
            {materials.length === 0 ? (
              <div className="text-center text-gray-400 py-4 border-2 border-dashed rounded">
                <FileTextOutlined className="text-xl mb-2" />
                <p>暂无材料，点击上方按钮添加</p>
              </div>
            ) : (
              <List
                dataSource={materials}
                renderItem={(material, index) => (
                  <List.Item className="flex items-start gap-3 p-3 border-b last:border-b-0">
                    <span className="font-medium text-gray-500 mt-2">
                      {index + 1}.
                    </span>
                    <div className="flex-1 grid grid-cols-12 gap-2">
                      <div className="col-span-4">
                        <Input
                          placeholder="材料名称"
                          value={material.name}
                          onChange={(e) =>
                            updateMaterial(index, "name", e.target.value)
                          }
                        />
                      </div>
                      <div className="col-span-3">
                        <Input
                          placeholder="说明（可选）"
                          value={material.description || ""}
                          onChange={(e) =>
                            updateMaterial(index, "description", e.target.value)
                          }
                        />
                      </div>
                      <div className="col-span-2 flex items-center justify-center">
                        <span className="flex items-center gap-1 text-sm">
                          <Switch
                            size="small"
                            checked={material.required}
                            onChange={(v) =>
                              updateMaterial(index, "required", v)
                            }
                          />
                          {material.required ? "必填" : "选填"}
                        </span>
                      </div>
                      <div className="col-span-2 flex items-center justify-center">
                        <span className="flex items-center gap-1 text-sm">
                          <Switch
                            size="small"
                            checked={!!material.canLack}
                            disabled={!material.required}
                            onChange={(v) =>
                              updateMaterial(index, "canLack", v)
                            }
                          />
                          {material.canLack ? "可容缺" : "不可容缺"}
                        </span>
                      </div>
                      <div className="col-span-1 flex justify-center">
                        <Button
                          type="text"
                          danger
                          size="small"
                          icon={<DeleteOutlined />}
                          onClick={() => removeMaterial(index)}
                        />
                      </div>
                    </div>
                  </List.Item>
                )}
              />
            )}
          </div>
        </Form>
      </Modal>
    </div>
  );
}

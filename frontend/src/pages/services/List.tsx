import { useState, useEffect } from 'react';
import {
  Card,
  Typography,
  App,
  Spin,
  Tag,
  Button,
  Row,
  Col,
  Empty,
  Descriptions,
  Modal,
  List
} from 'antd';
import {
  ClockCircleOutlined,
  FileTextOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined
} from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { serviceItemAPI } from '../../services/api';
import { ServiceItem, categoryTextMap, categoryColorMap } from '../../types';

const { Title, Text, Paragraph } = Typography;

export default function ServiceList() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<ServiceItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [detailModal, setDetailModal] = useState<{ visible: boolean; item: ServiceItem | null }>({
    visible: false,
    item: null
  });
  const user = useAuthStore(state => state.user);
  const { message } = App.useApp();

  const isEnterprise = user?.role === 'enterprise';

  const categories = [
    { key: null, label: '全部事项' },
    { key: 'cross_province_migration', label: '跨省迁移' },
    { key: 'completion_acceptance', label: '竣工验收' },
    { key: 'subsidy_application', label: '补贴申领' },
    { key: 'land_approval', label: '用地审批' }
  ];

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await serviceItemAPI.list();
      setItems(data.filter((item: ServiceItem) => item.enabled));
    } catch (error) {
      message.error('加载服务事项失败');
    } finally {
      setLoading(false);
    }
  };

  const filteredItems = selectedCategory
    ? items.filter(item => item.category === selectedCategory)
    : items;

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
        <Title level={3} style={{ margin: 0 }}>办事大厅</Title>
        <Text type="secondary">选择您需要办理的事项，在线提交材料，高效便捷</Text>
      </div>

      <div className="flex gap-2 mb-6 flex-wrap">
        {categories.map(cat => (
          <Tag.CheckableTag
            key={cat.key || 'all'}
            checked={selectedCategory === cat.key}
            onChange={() => setSelectedCategory(selectedCategory === cat.key ? null : cat.key)}
            className="px-4 py-2 rounded-lg text-sm"
          >
            {cat.label}
          </Tag.CheckableTag>
        ))}
      </div>

      {filteredItems.length === 0 ? (
        <Empty description="暂无相关服务事项" />
      ) : (
        <Row gutter={[16, 16]}>
          {filteredItems.map(item => (
            <Col xs={24} sm={12} lg={8} key={item.id}>
              <Card
                className="h-full hover:shadow-lg transition-shadow duration-300 cursor-pointer"
                onClick={() => setDetailModal({ visible: true, item })}
              >
                <div className="flex items-start justify-between mb-3">
                  <Tag color={categoryColorMap[item.category]} className="m-0">
                    {categoryTextMap[item.category]}
                  </Tag>
                  <span className="font-mono text-xs text-gray-400">{item.code}</span>
                </div>
                <Title level={5} style={{ marginBottom: 8 }}>{item.name}</Title>
                <Paragraph
                  ellipsis={{ rows: 2 }}
                  type="secondary"
                  className="text-sm mb-4"
                  style={{ minHeight: 44 }}
                >
                  {item.description}
                </Paragraph>
                <div className="flex items-center justify-between text-sm text-gray-500 mb-4">
                  <span className="flex items-center gap-1">
                    <ClockCircleOutlined />
                    {item.promiseDays}个工作日
                  </span>
                  <span className="flex items-center gap-1">
                    <FileTextOutlined />
                    {(item.materials as any[])?.length || 0}份材料
                  </span>
                </div>
                {isEnterprise && (
                  <Link to={`/applications/new?serviceId=${item.id}`}>
                    <Button
                      type="primary"
                      icon={<ArrowRightOutlined />}
                      onClick={(e) => e.stopPropagation()}
                      block
                    >
                      立即办理
                    </Button>
                  </Link>
                )}
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <Modal
        title="事项详情"
        open={detailModal.visible}
        onCancel={() => setDetailModal({ visible: false, item: null })}
        footer={[
          <Button key="close" onClick={() => setDetailModal({ visible: false, item: null })}>
            关闭
          </Button>,
          detailModal.item && isEnterprise && (
            <Link
              to={`/applications/new?serviceId=${detailModal.item.id}`}
              key="apply"
            >
              <Button type="primary" icon={<ArrowRightOutlined />}>
                立即办理
              </Button>
            </Link>
          )
        ]}
        width={650}
        destroyOnClose
      >
        {detailModal.item && (
          <div>
            <Descriptions bordered column={2} size="small" className="mb-4">
              <Descriptions.Item label="事项名称" span={2}>
                <div className="flex items-center gap-2">
                  {detailModal.item.name}
                  <Tag color={categoryColorMap[detailModal.item.category]}>
                    {categoryTextMap[detailModal.item.category]}
                  </Tag>
                </div>
              </Descriptions.Item>
              <Descriptions.Item label="事项编码">
                <span className="font-mono">{detailModal.item.code}</span>
              </Descriptions.Item>
              <Descriptions.Item label="承诺时限">
                <span className="text-orange-500 font-medium">
                  {detailModal.item.promiseDays}个工作日
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="事项描述" span={2}>
                {detailModal.item.description}
              </Descriptions.Item>
            </Descriptions>

            <Card
              size="small"
              title={
                <div className="flex items-center gap-2">
                  <FileTextOutlined />
                  材料清单
                  <Tag color="blue">
                    共{(detailModal.item.materials as any[])?.length || 0}份
                  </Tag>
                </div>
              }
            >
              {(detailModal.item.materials as any[])?.length === 0 ? (
                <Empty description="暂无材料要求" image={Empty.PRESENTED_IMAGE_SIMPLE} />
              ) : (
                <List
                  dataSource={detailModal.item.materials as any[]}
                  renderItem={(material, index) => (
                    <List.Item className="flex items-start gap-3 p-3 border-b last:border-b-0">
                      <span className="font-medium text-gray-500 mt-0.5">{index + 1}.</span>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{material.name}</span>
                          <Tag color={material.required ? 'red' : 'default'}>
                            {material.required ? '必填' : '选填'}
                          </Tag>
                          <CheckCircleOutlined className="text-green-500" />
                        </div>
                        {material.description && (
                          <p className="text-sm text-gray-500 mt-1">{material.description}</p>
                        )}
                      </div>
                    </List.Item>
                  )}
                />
              )}
            </Card>
          </div>
        )}
      </Modal>
    </div>
  );
}

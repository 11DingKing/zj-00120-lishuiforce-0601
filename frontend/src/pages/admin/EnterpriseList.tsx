import { useState, useEffect } from 'react';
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
  Modal,
  Descriptions
} from 'antd';
import {
  SearchOutlined,
  EyeOutlined,
  BuildOutlined,
  PhoneOutlined,
  IdcardOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { enterpriseAPI } from '../../services/api';
import { Enterprise } from '../../types';

const { Title, Text } = Typography;
const { Option } = Select;

export default function EnterpriseList() {
  const [loading, setLoading] = useState(true);
  const [enterprises, setEnterprises] = useState<Enterprise[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [keyword, setKeyword] = useState('');
  const [detailModal, setDetailModal] = useState<{ visible: boolean; enterprise: Enterprise | null }>({
    visible: false,
    enterprise: null
  });
  const { message } = App.useApp();

  useEffect(() => {
    loadData();
  }, [page, keyword]);

  const loadData = async () => {
    try {
      setLoading(true);
      const params: any = { page, pageSize };
      if (keyword) params.keyword = keyword;

      const res = await enterpriseAPI.list(params);
      setEnterprises(res.data || []);
      setTotal(res.total || 0);
    } catch (error) {
      message.error('加载企业列表失败');
    } finally {
      setLoading(false);
    }
  };

  const columns = [
    {
      title: '企业名称',
      dataIndex: 'name',
      ellipsis: true,
      render: (text: string, record: Enterprise) => (
        <div className="flex items-center gap-2">
          <BuildOutlined className="text-blue-500" />
          <span className="font-medium">{text}</span>
        </div>
      )
    },
    {
      title: '统一社会信用代码',
      dataIndex: 'creditCode',
      width: 200,
      render: (text: string) => <span className="font-mono text-sm">{text}</span>
    },
    {
      title: '法定代表人',
      dataIndex: 'legalPerson',
      width: 100,
      render: (text: string) => (
        <span className="flex items-center gap-1">
          <IdcardOutlined /> {text}
        </span>
      )
    },
    {
      title: '联系人',
      dataIndex: 'contactName',
      width: 100
    },
    {
      title: '联系电话',
      dataIndex: 'contactPhone',
      width: 130,
      render: (text: string) => (
        <span className="flex items-center gap-1">
          <PhoneOutlined /> {text}
        </span>
      )
    },
    {
      title: '所属行业',
      dataIndex: 'industry',
      width: 120,
      render: (text?: string) => text || <Text type="secondary">-</Text>
    },
    {
      title: '注册资本',
      dataIndex: 'registeredCapital',
      width: 120,
      render: (text?: string) => text || <Text type="secondary">-</Text>
    },
    {
      title: '注册时间',
      dataIndex: 'createdAt',
      width: 160,
      render: (time: string) => dayjs(time).format('YYYY-MM-DD')
    },
    {
      title: '操作',
      key: 'actions',
      width: 80,
      render: (_: any, record: Enterprise) => (
        <Button
          type="link"
          size="small"
          icon={<EyeOutlined />}
          onClick={() => setDetailModal({ visible: true, enterprise: record })}
        >
          详情
        </Button>
      )
    }
  ];

  return (
    <div>
      <div className="mb-6">
        <Title level={3} style={{ margin: 0 }}>企业管理</Title>
        <Text type="secondary">查看和管理入驻企业信息</Text>
      </div>

      <Card>
        <div className="flex flex-wrap gap-4 mb-4">
          <Input
            placeholder="搜索企业名称或信用代码"
            prefix={<SearchOutlined />}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            style={{ width: 300 }}
            allowClear
          />
          <Button
            type="primary"
            icon={<SearchOutlined />}
            onClick={loadData}
          >
            搜索
          </Button>
        </div>

        <div className="grid grid-cols-4 gap-4 mb-6">
          <Card size="small" className="text-center">
            <div className="text-2xl font-bold text-blue-600">{total}</div>
            <div className="text-sm text-gray-500">入驻企业总数</div>
          </Card>
          <Card size="small" className="text-center">
            <div className="text-2xl font-bold text-green-600">
              {enterprises.filter(e => e.industry).length}
            </div>
            <div className="text-sm text-gray-500">已完善行业信息</div>
          </Card>
          <Card size="small" className="text-center">
            <div className="text-2xl font-bold text-orange-600">
              {enterprises.filter(e => e.registeredCapital).length}
            </div>
            <div className="text-sm text-gray-500">已登记注册资本</div>
          </Card>
          <Card size="small" className="text-center">
            <div className="text-2xl font-bold text-purple-600">
              {new Set(enterprises.map(e => e.industry).filter(Boolean)).size}
            </div>
            <div className="text-sm text-gray-500">行业分类数</div>
          </Card>
        </div>

        <Table
          dataSource={enterprises}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: false,
            showTotal: (total) => `共 ${total} 家企业`,
            onChange: setPage
          }}
        />
      </Card>

      <Modal
        title="企业详情"
        open={detailModal.visible}
        onCancel={() => setDetailModal({ visible: false, enterprise: null })}
        footer={[
          <Button key="close" onClick={() => setDetailModal({ visible: false, enterprise: null })}>
            关闭
          </Button>
        ]}
        width={600}
      >
        {detailModal.enterprise && (
          <Descriptions bordered column={2} size="small">
            <Descriptions.Item label="企业名称" span={2}>
              {detailModal.enterprise.name}
            </Descriptions.Item>
            <Descriptions.Item label="统一社会信用代码" span={2}>
              <span className="font-mono">{detailModal.enterprise.creditCode}</span>
            </Descriptions.Item>
            <Descriptions.Item label="法定代表人">
              {detailModal.enterprise.legalPerson}
            </Descriptions.Item>
            <Descriptions.Item label="企业联系人">
              {detailModal.enterprise.contactName}
            </Descriptions.Item>
            <Descriptions.Item label="联系电话">
              {detailModal.enterprise.contactPhone}
            </Descriptions.Item>
            <Descriptions.Item label="所属行业">
              {detailModal.enterprise.industry || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="注册资本">
              {detailModal.enterprise.registeredCapital || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="注册时间">
              {dayjs(detailModal.enterprise.createdAt).format('YYYY-MM-DD')}
            </Descriptions.Item>
            <Descriptions.Item label="企业地址" span={2}>
              {detailModal.enterprise.address}
            </Descriptions.Item>
            <Descriptions.Item label="经营范围" span={2}>
              {detailModal.enterprise.businessScope || '-'}
            </Descriptions.Item>
          </Descriptions>
        )}
      </Modal>
    </div>
  );
}

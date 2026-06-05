import { useState, useEffect } from 'react';
import { 
  Card, 
  Form, 
  Button, 
  Typography, 
  App, 
  Spin, 
  Alert, 
  Steps, 
  List, 
  Checkbox, 
  Space,
  Tag,
  Descriptions,
  Modal,
  Upload
} from 'antd';
import { 
  FileTextOutlined, 
  ClockCircleOutlined, 
  UploadOutlined,
  ArrowLeftOutlined,
  SendOutlined,
  InboxOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { serviceItemAPI, enterpriseAPI, applicationAPI } from '../../services/api';
import { ServiceItem, categoryTextMap, MaterialItem } from '../../types';

const { Title, Text } = Typography;
const { Step } = Steps;
const { Dragger } = Upload;

export default function ApplicationCreate() {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [serviceItems, setServiceItems] = useState<ServiceItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<ServiceItem | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [hasProfile, setHasProfile] = useState(true);
  const [checkedMaterials, setCheckedMaterials] = useState<Record<string, boolean>>({});
  const [uploadedFiles, setUploadedFiles] = useState<Record<string, any[]>>({});
  const [confirmModal, setConfirmModal] = useState(false);
  const navigate = useNavigate();
  const { message } = App.useApp();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [items, profile] = await Promise.all([
        serviceItemAPI.list({ enabled: true }),
        enterpriseAPI.getProfile().catch(() => null)
      ]);
      setServiceItems(items);
      setHasProfile(!!profile);
    } catch (error) {
      message.error('加载数据失败');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectItem = (item: ServiceItem) => {
    setSelectedItem(item);
    setCurrentStep(1);
    const initialChecked: Record<string, boolean> = {};
    const initialFiles: Record<string, any[]> = {};
    item.materials.forEach(m => {
      initialChecked[m.name] = false;
      initialFiles[m.name] = [];
    });
    setCheckedMaterials(initialChecked);
    setUploadedFiles(initialFiles);
  };

  const handleMaterialCheck = (materialName: string, checked: boolean) => {
    setCheckedMaterials(prev => ({ ...prev, [materialName]: checked }));
  };

  const handleUpload = (materialName: string, fileList: any[]) => {
    setUploadedFiles(prev => ({ ...prev, [materialName]: fileList }));
  };

  const canProceed = () => {
    if (!selectedItem) return false;
    return selectedItem.materials
      .filter(m => m.required)
      .every(m => checkedMaterials[m.name]);
  };

  const handleSubmit = async () => {
    if (!selectedItem) return;
    
    setSubmitting(true);
    try {
      const submittedMaterials = Object.entries(checkedMaterials)
        .filter(([_, checked]) => checked)
        .map(([name]) => ({
          name,
          fileName: uploadedFiles[name]?.[0]?.name || `${name}.pdf`,
          uploadedAt: new Date().toISOString()
        }));

      await applicationAPI.create({
        serviceItemId: selectedItem.id,
        submittedMaterials
      });

      message.success('申请提交成功！');
      navigate('/applications');
    } catch (error: any) {
      if (error.response?.data?.message?.includes('企业档案')) {
        message.error('请先完善企业档案');
        setHasProfile(false);
      } else {
        message.error(error.response?.data?.message || '提交失败');
      }
    } finally {
      setSubmitting(false);
      setConfirmModal(false);
    }
  };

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
        <div className="flex items-center gap-3 mb-2">
          {currentStep > 0 && (
            <Button 
              type="text" 
              icon={<ArrowLeftOutlined />} 
              onClick={() => {
                if (currentStep === 1) {
                  setCurrentStep(0);
                  setSelectedItem(null);
                } else {
                  setCurrentStep(currentStep - 1);
                }
              }}
            >
              返回
            </Button>
          )}
          <Title level={3} style={{ margin: 0 }}>发起办事申请</Title>
        </div>
        <Text type="secondary">选择服务事项，提交材料，快速办理</Text>
      </div>

      {!hasProfile && (
        <Alert
          message="请先完善企业档案"
          description="完善企业档案后才能发起办事申请"
          type="error"
          showIcon
          action={
            <Button type="primary" size="small" onClick={() => navigate('/enterprise/profile')}>
              去完善
            </Button>
          }
          className="mb-6"
        />
      )}

      <Steps current={currentStep} className="mb-8">
        <Step title="选择事项" description="选择需要办理的服务" />
        <Step title="提交材料" description="上传所需材料" />
        <Step title="确认提交" description="确认信息并提交" />
      </Steps>

      {currentStep === 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {serviceItems.map(item => (
            <Card
              key={item.id}
              hoverable
              className="card-hover cursor-pointer"
              onClick={() => hasProfile && handleSelectItem(item)}
              style={{ opacity: hasProfile ? 1 : 0.6 }}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <FileTextOutlined className="text-xl text-blue-500" />
                    <span className="font-semibold text-lg">{item.name}</span>
                  </div>
                  <Tag color="blue" className="mb-2">
                    {categoryTextMap[item.category]}
                  </Tag>
                  <p className="text-gray-600 text-sm mb-3">{item.description}</p>
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    <span className="flex items-center gap-1">
                      <ClockCircleOutlined />
                      承诺办结：{item.promiseDays}个工作日
                    </span>
                    <span>需提交材料：{item.materials.length}份</span>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {currentStep === 1 && selectedItem && (
        <Card title={selectedItem.name}>
          <Descriptions size="small" column={2} className="mb-4">
            <Descriptions.Item label="事项编码">{selectedItem.code}</Descriptions.Item>
            <Descriptions.Item label="承诺时限">{selectedItem.promiseDays}个工作日</Descriptions.Item>
            <Descriptions.Item label="预计完成">
              <Text type="success">
                {dayjs().add(selectedItem.promiseDays, 'day').format('YYYY-MM-DD')}
              </Text>
            </Descriptions.Item>
            <Descriptions.Item label="材料数">{selectedItem.materials.length}份</Descriptions.Item>
          </Descriptions>

          <div className="mb-4 p-3 bg-blue-50 rounded">
            <Text type="secondary">
              <strong>温馨提示：</strong>请勾选并上传所有必填材料（标记为<span className="text-red-500"> * </span>的项）
            </Text>
          </div>

          <List
            dataSource={selectedItem.materials}
            renderItem={(material: MaterialItem) => (
              <List.Item className="flex flex-col items-start !p-4 border-b last:border-b-0">
                <div className="flex items-center gap-3 w-full mb-2">
                  <Checkbox
                    checked={checkedMaterials[material.name]}
                    onChange={(e) => handleMaterialCheck(material.name, e.target.checked)}
                  >
                    <span>
                      {material.name}
                      {material.required && <span className="text-red-500"> *</span>}
                    </span>
                  </Checkbox>
                  {material.required && !checkedMaterials[material.name] && (
                    <Tag color="orange">必填</Tag>
                  )}
                  {checkedMaterials[material.name] && (
                    <Tag color="green">已准备</Tag>
                  )}
                </div>
                {material.description && (
                  <Text type="secondary" className="text-sm ml-7 mb-2">
                    说明：{material.description}
                  </Text>
                )}
                {checkedMaterials[material.name] && (
                  <div className="w-full ml-7 mt-2">
                    <Dragger
                      multiple={false}
                      fileList={uploadedFiles[material.name] || []}
                      beforeUpload={() => false}
                      onChange={({ fileList }) => handleUpload(material.name, fileList)}
                      maxCount={1}
                      accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    >
                      <p className="ant-upload-drag-icon">
                        <InboxOutlined />
                      </p>
                      <p className="ant-upload-text">点击或拖拽文件到此处上传</p>
                      <p className="ant-upload-hint">
                        支持 PDF、Word、图片格式
                      </p>
                    </Dragger>
                  </div>
                )}
              </List.Item>
            )}
          />

          <div className="flex justify-end gap-3 mt-6">
            <Button onClick={() => setCurrentStep(0)}>上一步</Button>
            <Button 
              type="primary" 
              onClick={() => setCurrentStep(2)}
              disabled={!canProceed()}
            >
              下一步
            </Button>
          </div>
        </Card>
      )}

      {currentStep === 2 && selectedItem && (
        <Card title="确认申请信息">
          <Descriptions bordered column={2} className="mb-4">
            <Descriptions.Item label="事项名称" span={2}>
              {selectedItem.name}
            </Descriptions.Item>
            <Descriptions.Item label="事项编码">{selectedItem.code}</Descriptions.Item>
            <Descriptions.Item label="事项类型">
              {categoryTextMap[selectedItem.category]}
            </Descriptions.Item>
            <Descriptions.Item label="承诺办结">
              {selectedItem.promiseDays}个工作日
            </Descriptions.Item>
            <Descriptions.Item label="预计完成">
              <Text type="success">
                {dayjs().add(selectedItem.promiseDays, 'day').format('YYYY-MM-DD')}
              </Text>
            </Descriptions.Item>
            <Descriptions.Item label="已提交材料" span={2}>
              <Space wrap>
                {Object.entries(checkedMaterials)
                  .filter(([_, checked]) => checked)
                  .map(([name]) => (
                    <Tag key={name} color="green">{name}</Tag>
                  ))}
              </Space>
            </Descriptions.Item>
          </Descriptions>

          <Alert
            message="提交须知"
            description={[
              '1. 我确认所提交的材料真实有效',
              '2. 我了解办理流程和时限要求',
              '3. 我将配合后续可能的补充材料要求'
            ].join('\n')}
            type="info"
            showIcon
            className="mb-4"
          />

          <div className="flex justify-end gap-3">
            <Button onClick={() => setCurrentStep(1)}>上一步</Button>
            <Button 
              type="primary" 
              icon={<SendOutlined />}
              onClick={() => setConfirmModal(true)}
            >
              提交申请
            </Button>
          </div>
        </Card>
      )}

      <Modal
        title="确认提交申请"
        open={confirmModal}
        onOk={handleSubmit}
        onCancel={() => setConfirmModal(false)}
        confirmLoading={submitting}
        okText="确认提交"
        cancelText="取消"
      >
        <p>您确定要提交 <strong>{selectedItem?.name}</strong> 申请吗？</p>
        <p className="text-gray-500 text-sm">
          提交后将进入受理流程，您可以在"我的申请"中查看进度。
        </p>
      </Modal>
    </div>
  );
}

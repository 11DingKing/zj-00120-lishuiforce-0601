import { useState, useEffect } from 'react';
import { Card, Form, Input, Button, Typography, App, Spin, Alert, Descriptions, Tag } from 'antd';
import { SaveOutlined, EditOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { enterpriseAPI } from '../../services/api';
import { Enterprise } from '../../types';

const { Title, Text } = Typography;
const { TextArea } = Input;

export default function EnterpriseProfile() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<Enterprise | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const { message } = App.useApp();

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      setLoading(true);
      const data = await enterpriseAPI.getProfile();
      setProfile(data);
      form.setFieldsValue(data);
    } catch (error: any) {
      if (error.response?.status !== 404) {
        message.error('加载企业档案失败');
      }
    } finally {
      setLoading(false);
    }
  };

  const onFinish = async (values: any) => {
    setSaving(true);
    try {
      if (profile) {
        await enterpriseAPI.updateProfile(values);
        message.success('企业档案更新成功');
      } else {
        await enterpriseAPI.createProfile(values);
        message.success('企业档案创建成功');
      }
      setIsEditing(false);
      loadProfile();
    } catch (error: any) {
      message.error(error.response?.data?.message || '保存失败');
    } finally {
      setSaving(false);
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
      <div className="flex items-center justify-between mb-6">
        <div>
          <Title level={3} style={{ margin: 0 }}>企业档案</Title>
          <Text type="secondary">完善企业信息，享受便捷服务</Text>
        </div>
        {profile && !isEditing && (
          <Button type="primary" icon={<EditOutlined />} onClick={() => setIsEditing(true)}>
            编辑档案
          </Button>
        )}
      </div>

      {!profile && !isEditing ? (
        <Card className="mb-6">
          <Alert
            message="您还未建立企业档案"
            description="请先完善企业档案，才能发起办事申请"
            type="warning"
            showIcon
            action={
              <Button type="primary" size="small" onClick={() => setIsEditing(true)}>
              立即完善
              </Button>
            }
          />
        </Card>
      ) : null}

      {profile && !isEditing ? (
        <Card>
          <Descriptions title="企业基本信息" bordered column={2}>
            <Descriptions.Item label="企业名称" span={2}>
              {profile.name}
            </Descriptions.Item>
            <Descriptions.Item label="统一社会信用代码" span={2}>
              <span className="font-mono">{profile.creditCode}</span>
            </Descriptions.Item>
            <Descriptions.Item label="法定代表人">
              {profile.legalPerson}
            </Descriptions.Item>
            <Descriptions.Item label="企业联系人">
              {profile.contactName}
            </Descriptions.Item>
            <Descriptions.Item label="联系电话">
              {profile.contactPhone}
            </Descriptions.Item>
            <Descriptions.Item label="所属行业">
              {profile.industry || <Text type="secondary">未填写</Text>}
            </Descriptions.Item>
            <Descriptions.Item label="注册资本">
              {profile.registeredCapital || <Text type="secondary">未填写</Text>}
            </Descriptions.Item>
            <Descriptions.Item label="企业地址" span={2}>
              {profile.address}
            </Descriptions.Item>
            <Descriptions.Item label="经营范围" span={2}>
              {profile.businessScope || <Text type="secondary">未填写</Text>}
            </Descriptions.Item>
            <Descriptions.Item label="创建时间">
              {new Date(profile.createdAt).toLocaleString()}
            </Descriptions.Item>
            <Descriptions.Item label="档案状态">
              <Tag color="green">
                <CheckCircleOutlined /> 已建档
              </Tag>
            </Descriptions.Item>
          </Descriptions>
        </Card>
      ) : (
        <Card title={profile ? '编辑企业档案' : '完善企业档案'}>
          <Form
            form={form}
            layout="vertical"
            onFinish={onFinish}
            initialValues={profile || {}}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Form.Item
                name="name"
                label="企业名称"
                rules={[{ required: true, message: '请输入企业名称' }]}
              >
                <Input placeholder="请输入企业全称" />
              </Form.Item>

              <Form.Item
                name="creditCode"
                label="统一社会信用代码"
                rules={[
                  { required: true, message: '请输入统一社会信用代码' },
                  { len: 18, message: '信用代码为18位' }
                ]}
              >
                <Input placeholder="18位统一社会信用代码" maxLength={18} />
              </Form.Item>

              <Form.Item
                name="legalPerson"
                label="法定代表人"
                rules={[{ required: true, message: '请输入法定代表人姓名' }]}
              >
                <Input placeholder="请输入法定代表人姓名" />
              </Form.Item>

              <Form.Item
                name="contactName"
                label="企业联系人"
                rules={[{ required: true, message: '请输入联系人姓名' }]}
              >
                <Input placeholder="请输入联系人姓名" />
              </Form.Item>

              <Form.Item
                name="contactPhone"
                label="联系电话"
                rules={[
                  { required: true, message: '请输入联系电话' },
                  { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号' }
                ]}
              >
                <Input placeholder="请输入手机号码" maxLength={11} />
              </Form.Item>

              <Form.Item
                name="industry"
                label="所属行业"
              >
                <Input placeholder="如：装备制造、电子信息" />
              </Form.Item>

              <Form.Item
                name="registeredCapital"
                label="注册资本"
              >
                <Input placeholder="如：5000万人民币" />
              </Form.Item>

              <Form.Item
                name="address"
                label="企业地址"
                rules={[{ required: true, message: '请输入企业地址' }]}
              >
                <Input placeholder="详细地址" />
              </Form.Item>

              <Form.Item
                name="businessScope"
                label="经营范围"
                rules={[{ required: false }]}
              >
                <TextArea rows={3} placeholder="请输入经营范围" />
              </Form.Item>
            </div>

            <div className="flex justify-end gap-3 mt-4">
              {profile && (
                <Button onClick={() => setIsEditing(false)}>
                  取消
                </Button>
              )}
              <Button
                type="primary"
                htmlType="submit"
                loading={saving}
                icon={<SaveOutlined />}
              >
                {saving ? '保存中...' : '保存档案'}
              </Button>
            </div>
          </Form>
        </Card>
      )}
    </div>
  );
}

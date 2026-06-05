import { useState } from 'react';
import { Form, Input, Button, Card, Typography, Alert, App, Select } from 'antd';
import { UserOutlined, LockOutlined, PhoneOutlined, TeamOutlined } from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { authAPI } from '../services/api';

const { Title, Text } = Typography;
const { Option } = Select;

export default function Register() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const login = useAuthStore(state => state.login);
  const navigate = useNavigate();
  const { message } = App.useApp();

  const onFinish = async (values: any) => {
    setLoading(true);
    setError('');
    try {
      const result = await authAPI.register(values);
      login(result.token, result.user);
      message.success('注册成功');
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.message || '注册失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-cyan-50 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="text-5xl mb-4">🏛️</div>
          <Title level={2} style={{ margin: 0, color: '#1890ff' }}>
            丽水经开区
          </Title>
          <Title level={3} style={{ margin: '8px 0 4px 0' }}>
            经心办政企服务平台
          </Title>
          <Text type="secondary">
            用户注册
          </Text>
        </div>

        <Card className="shadow-lg" bordered={false}>
          <Title level={4} style={{ textAlign: 'center', marginBottom: 24 }}>
            账号注册
          </Title>

          {error && (
            <Alert
              message={error}
              type="error"
              showIcon
              style={{ marginBottom: 16 }}
              closable
              onClose={() => setError('')}
            />
          )}

          <Form
            name="register"
            onFinish={onFinish}
            autoComplete="off"
            size="large"
          >
            <Form.Item
              name="role"
              initialValue="enterprise"
              rules={[{ required: true, message: '请选择用户类型' }]}
            >
              <Select prefix={<TeamOutlined />}>
                <Option value="enterprise">企业用户</Option>
                <Option value="operator">运营人员</Option>
                <Option value="admin">管理员</Option>
              </Select>
            </Form.Item>

            <Form.Item
              name="username"
              rules={[
                { required: true, message: '请输入用户名' },
                { min: 4, message: '用户名至少4位' }
              ]}
            >
              <Input
                prefix={<UserOutlined />}
                placeholder="用户名（至少4位）"
              />
            </Form.Item>

            <Form.Item
              name="name"
              rules={[{ required: true, message: '请输入姓名' }]}
            >
              <Input
                prefix={<UserOutlined />}
                placeholder="真实姓名"
              />
            </Form.Item>

            <Form.Item
              name="phone"
              rules={[
                { required: true, message: '请输入手机号' },
                { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号' }
              ]}
            >
              <Input
                prefix={<PhoneOutlined />}
                placeholder="手机号码"
              />
            </Form.Item>

            <Form.Item
              name="password"
              rules={[
                { required: true, message: '请输入密码' },
                { min: 6, message: '密码至少6位' }
              ]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                placeholder="密码（至少6位）"
              />
            </Form.Item>

            <Form.Item
              name="confirmPassword"
              dependencies={['password']}
              rules={[
                { required: true, message: '请确认密码' },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value || getFieldValue('password') === value) {
                      return Promise.resolve();
                    }
                    return Promise.reject(new Error('两次输入的密码不一致'));
                  }
                })
              ]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                placeholder="确认密码"
              />
            </Form.Item>

            <Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                loading={loading}
                block
              >
                注 册
              </Button>
            </Form.Item>
          </Form>

          <div className="text-center">
            <Text type="secondary">
              已有账号？<Link to="/login">立即登录</Link>
            </Text>
          </div>
        </Card>
      </div>
    </div>
  );
}

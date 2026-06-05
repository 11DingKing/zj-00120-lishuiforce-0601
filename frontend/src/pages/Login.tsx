import { useState } from 'react';
import { Form, Input, Button, Card, Typography, Alert, App } from 'antd';
import { UserOutlined, LockOutlined, LoginOutlined } from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { authAPI } from '../services/api';

const { Title, Text } = Typography;

export default function Login() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const login = useAuthStore(state => state.login);
  const navigate = useNavigate();
  const { message } = App.useApp();

  const onFinish = async (values: { username: string; password: string }) => {
    setLoading(true);
    setError('');
    try {
      const result = await authAPI.login(values);
      login(result.token, result.user);
      message.success('登录成功');
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.message || '登录失败，请检查用户名和密码');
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
            中国开发区营商环境百佳案例 · 一日办结
          </Text>
        </div>

        <Card className="shadow-lg" bordered={false}>
          <Title level={4} style={{ textAlign: 'center', marginBottom: 24 }}>
            用户登录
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
            name="login"
            onFinish={onFinish}
            autoComplete="off"
            size="large"
          >
            <Form.Item
              name="username"
              rules={[{ required: true, message: '请输入用户名' }]}
            >
              <Input
                prefix={<UserOutlined />}
                placeholder="用户名"
              />
            </Form.Item>

            <Form.Item
              name="password"
              rules={[{ required: true, message: '请输入密码' }]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                placeholder="密码"
              />
            </Form.Item>

            <Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                loading={loading}
                block
                icon={<LoginOutlined />}
              >
                登 录
              </Button>
            </Form.Item>
          </Form>

          <div className="text-center mt-4">
            <Text type="secondary">
              还没有账号？<Link to="/register">立即注册</Link>
            </Text>
          </div>

          <div className="mt-6 p-3 bg-gray-50 rounded text-sm">
            <Text type="secondary">
              <strong>测试账号：</strong><br />
              企业用户：enterprise / 123456<br />
              运营人员：operator / 123456<br />
              管理员：admin / 123456
            </Text>
          </div>
        </Card>
      </div>
    </div>
  );
}

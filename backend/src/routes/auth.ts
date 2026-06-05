import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { AppDataSource } from '../data-source';
import { User } from '../entities/User';
import { authMiddleware, generateToken, AuthRequest } from '../middleware/auth';

const router = Router();

router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.findOne({ 
      where: { username },
      relations: ['enterprise']
    });

    if (!user) {
      return res.status(401).json({ message: '用户名或密码错误' });
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return res.status(401).json({ message: '用户名或密码错误' });
    }

    const token = generateToken(user.id);
    const { password: _, ...userWithoutPassword } = user;

    res.json({ token, user: userWithoutPassword });
  } catch (error) {
    res.status(500).json({ message: '登录失败', error });
  }
});

router.post('/register', async (req, res) => {
  try {
    const { username, password, name, phone, role } = req.body;
    
    if (!['enterprise', 'operator', 'admin'].includes(role)) {
      return res.status(400).json({ message: '无效的角色类型' });
    }

    const userRepo = AppDataSource.getRepository(User);
    const existing = await userRepo.findOne({ where: { username } });
    
    if (existing) {
      return res.status(400).json({ message: '用户名已存在' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = userRepo.create({
      username,
      password: hashedPassword,
      name,
      phone,
      role: role as User['role'],
    });

    await userRepo.save(user);
    const token = generateToken(user.id);
    const { password: _, ...userWithoutPassword } = user;

    res.status(201).json({ token, user: userWithoutPassword });
  } catch (error) {
    res.status(500).json({ message: '注册失败', error });
  }
});

router.get('/me', authMiddleware(), (req: AuthRequest, res) => {
  if (req.user) {
    const { password: _, ...userWithoutPassword } = req.user;
    res.json(userWithoutPassword);
  } else {
    res.status(401).json({ message: '未登录' });
  }
});

router.post('/logout', authMiddleware(), (req, res) => {
  res.json({ message: '登出成功' });
});

export default router;

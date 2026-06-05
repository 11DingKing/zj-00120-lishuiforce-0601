import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { User, UserRole } from '../entities/User';
import { AppDataSource } from '../data-source';

const JWT_SECRET = 'lishuiforce-jwt-secret-2026';

export interface AuthRequest extends Request {
  user?: User;
}

export const authMiddleware = (requiredRoles?: UserRole[]) => {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: '未提供认证令牌' });
      }

      const token = authHeader.substring(7);
      const decoded = jwt.verify(token, JWT_SECRET) as { userId: number };

      const userRepo = AppDataSource.getRepository(User);
      const user = await userRepo.findOne({ 
        where: { id: decoded.userId },
        relations: ['enterprise']
      });

      if (!user) {
        return res.status(401).json({ message: '用户不存在' });
      }

      if (requiredRoles && !requiredRoles.includes(user.role)) {
        return res.status(403).json({ message: '权限不足' });
      }

      req.user = user;
      next();
    } catch (error) {
      return res.status(401).json({ message: '认证失败' });
    }
  };
};

export const generateToken = (userId: number) => {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '7d' });
};

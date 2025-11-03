import { ApiDocsConfig } from '../decorators/api-docs.decorator';

// Ejemplo para otros módulos (Auth, Users, etc.)
export const AUTH_API_DOCS = {
  LOGIN: {
    summary: 'User login',
    description: 'Authenticate user with email and password',
    successResponse: {
      status: 200,
      description: 'Login successful',
      schema: {
        example: {
          success: true,
          data: { 
            access_token: 'jwt_token_here',
            user: { id: 1, email: 'user@example.com' }
          },
          status: 200,
          message: 'Login successful'
        }
      }
    },
    errorResponses: [
      { status: 400, description: 'Bad Request - Invalid credentials' },
      { status: 401, description: 'Unauthorized - Invalid email or password' }
    ]
  } as ApiDocsConfig,

  REGISTER: {
    summary: 'User registration',
    description: 'Register a new user account',
    successResponse: {
      status: 201,
      description: 'User registered successfully',
      schema: {
        example: {
          success: true,
          data: { 
            user: { id: 1, email: 'newuser@example.com' }
          },
          status: 201,
          message: 'User registered successfully'
        }
      }
    },
    errorResponses: [
      { status: 400, description: 'Bad Request - Invalid data' },
      { status: 409, description: 'Conflict - User already exists' }
    ]
  } as ApiDocsConfig
} as const;

export const USERS_API_DOCS = {
  GET_PROFILE: {
    summary: 'Get user profile',
    description: 'Retrieve current user profile information',
    successResponse: {
      status: 200,
      description: 'Profile retrieved successfully',
      schema: {
        example: {
          success: true,
          data: { 
            id: 1,
            email: 'user@example.com',
            name: 'John Doe',
            createdAt: '2024-01-01T00:00:00.000Z'
          },
          status: 200,
          message: 'Profile retrieved successfully'
        }
      }
    },
    errorResponses: [
      { status: 401, description: 'Unauthorized - Invalid token' },
      { status: 404, description: 'Not Found - User not found' }
    ]
  } as ApiDocsConfig,

  UPDATE_PROFILE: {
    summary: 'Update user profile',
    description: 'Update current user profile information',
    successResponse: {
      status: 200,
      description: 'Profile updated successfully',
      schema: {
        example: {
          success: true,
          data: { 
            id: 1,
            email: 'user@example.com',
            name: 'John Updated',
            updatedAt: '2024-01-01T00:00:00.000Z'
          },
          status: 200,
          message: 'Profile updated successfully'
        }
      }
    },
    errorResponses: [
      { status: 400, description: 'Bad Request - Invalid data' },
      { status: 401, description: 'Unauthorized - Invalid token' },
      { status: 404, description: 'Not Found - User not found' }
    ]
  } as ApiDocsConfig
} as const; 
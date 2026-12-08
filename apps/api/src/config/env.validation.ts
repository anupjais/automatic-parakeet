import Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),

  RESEND_API_KEY: Joi.when('NODE_ENV', {
    is: 'test',
    // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional schema property
    then: Joi.string().trim().allow('').optional(),
    otherwise: Joi.string().trim().required(),
  }),

  EMAIL_FROM: Joi.when('NODE_ENV', {
    is: 'test',
    // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional schema property
    then: Joi.string().trim().allow('').optional(),
    otherwise: Joi.string().trim().required(),
  }),

  // Cloudinary Image Storage
  CLOUDINARY_CLOUD_NAME: Joi.when('NODE_ENV', {
    is: 'test',
    // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional schema property
    then: Joi.string().trim().allow('').optional(),
    otherwise: Joi.string().trim().required(),
  }),

  CLOUDINARY_API_KEY: Joi.when('NODE_ENV', {
    is: 'test',
    // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional schema property
    then: Joi.string().trim().allow('').optional(),
    otherwise: Joi.string().trim().required(),
  }),

  CLOUDINARY_API_SECRET: Joi.when('NODE_ENV', {
    is: 'test',
    // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional schema property
    then: Joi.string().trim().allow('').optional(),
    otherwise: Joi.string().trim().required(),
  }),

  PORT: Joi.number().port().default(3001),

  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgres', 'postgresql'] })
    .required(),

  // Observability credentials
  OBSERVE_APP_KEY: Joi.when('NODE_ENV', {
    is: 'production',
    // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional schema property
    then: Joi.string().trim().required(),
    otherwise: Joi.string().trim().allow('').optional(),
  }),

  OBSERVE_APP_SECRET: Joi.when('NODE_ENV', {
    is: 'production',
    // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional schema property
    then: Joi.string().trim().required(),
    otherwise: Joi.string().trim().allow('').optional(),
  }),

  // JWT Authentication
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),

  JWT_REFRESH_SECRET: Joi.string().min(32).required(),

  JWT_ACCESS_TTL: Joi.string().default('15m'),

  JWT_REFRESH_TTL: Joi.string().default('7d'),

  // Cookie Configuration
  COOKIE_SECURE: Joi.boolean()
    .truthy('true')
    .falsy('false')
    .when('NODE_ENV', {
      is: 'production',
      // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional schema property
      then: Joi.boolean().valid(true).default(true),
      otherwise: Joi.boolean().default(false),
    }),

  FRONTEND_ORIGIN: Joi.when('NODE_ENV', {
    is: 'production',
    // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional schema property
    then: Joi.string()
      .uri({ scheme: ['https'] })
      .required(),
    otherwise: Joi.string()
      .uri({ scheme: ['http', 'https'] })
      .default('http://localhost:3000'),
  }),
}).prefs({
  abortEarly: false,
});

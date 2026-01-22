import swaggerJSDoc from 'swagger-jsdoc';
import path from 'path';

const isProdBuild = __dirname.includes('dist');

// When running TS directly: __dirname -> src/config
// When running compiled JS: __dirname -> dist/config
const docsGlob = isProdBuild
    ? path.join(__dirname, '..', 'docs', '*.yaml')      // dist/docs/*.yaml
    : path.join(process.cwd(), 'src', 'docs', '*.yaml'); // src/docs/*.yaml

const routesGlob = isProdBuild
    ? path.join(__dirname, '..', 'routes', '*.js')      // dist/routes/*.js
    : path.join(process.cwd(), 'src', 'routes', '*.ts'); // src/routes/*.ts

const controllersGlob = isProdBuild
    ? path.join(__dirname, '..', 'controllers', '*.js') // dist/controllers/*.js
    : path.join(process.cwd(), 'src', 'controllers', '*.ts'); // src/controllers/*.ts

export const swaggerSpec = swaggerJSDoc({
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'STP SaaS API',
            version: '1.0.0',
            description: 'API documentation for STP multi-tenant SaaS backend',
        },
        servers: [
            {
                url: 'http://localhost:' + (process.env.PORT || 5000),
                description: 'Local server',
            },
        ],
        components: {
            securitySchemes: {
                BearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                    description:
                        'Paste ONLY the ACCESS token here (from /api/auth/login). ' +
                        'Do NOT use refreshToken in Authorize. Refresh token must be sent only in /api/auth/refresh request body.',
                },
            },
        },

        // OPTIONAL: If you want every API to be protected by default in Swagger UI,
        // uncomment below. Then for /login and /refresh, you must set `security: []` in YAML.
        // security: [{ BearerAuth: [] }],
    },

    apis: [docsGlob, routesGlob, controllersGlob],
});

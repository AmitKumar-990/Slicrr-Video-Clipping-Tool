import ts from 'typescript-eslint';
export default ts.config({ignores:['frontend/dist/**','backend/dist/**','dist/**','.data/**','node_modules/**']},...ts.configs.recommended);

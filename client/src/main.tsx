// main.tsx – entry point: mounts <App/> into index.html's #root
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/css/wolfie_lists.css';
import App from '@/App';

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <App />
    </StrictMode>
);
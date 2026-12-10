import { BrowserRouter } from 'react-router-dom';
import { BASE_URL } from './config';
import AppProviders from './context/AppProviders';
import AppRoutes from './routes/AppRoutes';
import NotificationToast from './components/common/NotificationToast';

function App() {
  return (
    <AppProviders>
      <BrowserRouter basename={BASE_URL}>
        <NotificationToast />
        <AppRoutes />
      </BrowserRouter>
    </AppProviders>
  );
}

export default App;

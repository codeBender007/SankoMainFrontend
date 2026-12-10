import { AuthProvider } from './AuthContext';
import { NotificationProvider } from './NotificationContext';
import { MachineProvider } from './MachineContext';
import { ToolProvider } from './ToolContext';
import { InventoryProvider } from './InventoryContext';
import { MaintenanceProvider } from './MaintenanceContext';
import { BreakdownProvider } from './BreakdownContext';
import { AssetProvider } from './AssetContext';

// Composes all shared feature contexts in dependency order
const AppProviders = ({ children }) => (
  <AuthProvider>
    <NotificationProvider>
      <MachineProvider>
        <AssetProvider>
          <ToolProvider>
            <InventoryProvider>
              <MaintenanceProvider>
                <BreakdownProvider>{children}</BreakdownProvider>
              </MaintenanceProvider>
            </InventoryProvider>
          </ToolProvider>
        </AssetProvider>
      </MachineProvider>
    </NotificationProvider>
  </AuthProvider>
);

export default AppProviders;

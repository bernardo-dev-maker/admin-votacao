import './style.css';
import { register, startRouter } from './lib/router';
import { LoginPage } from './pages/Login';
import { DashboardPage } from './pages/Dashboard';
import { EventosPage } from './pages/Eventos';
import { EventoDetalhePage } from './pages/EventoDetalhe';
import { UsuariosPage } from './pages/Usuarios';
import { LimitesPage } from './pages/Limites';
import { AuditoriaPage } from './pages/Auditoria';
import { FinanceiroPage } from './pages/Financeiro';
import { ForgotPasswordPage } from './pages/ForgotPassword';
import { ResetPasswordPage } from './pages/ResetPassword';


// ============================================
// Rotas
// ============================================

register('/', LoginPage);
register('/esqueci-senha', ForgotPasswordPage);
register('/reset-senha', ResetPasswordPage);
register('/dashboard', DashboardPage);
register('/eventos', EventosPage);
register('/eventos/:id', EventoDetalhePage);
register('/usuarios', UsuariosPage);
register('/limites', LimitesPage);
register('/auditoria', AuditoriaPage);
register('/financeiro', FinanceiroPage);

// ============================================
// Start
// ============================================

startRouter();
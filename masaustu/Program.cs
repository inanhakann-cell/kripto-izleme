using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace KriptoIzleme
{
    static class Program
    {
        [STAThread]
        static void Main()
        {
            using (var kilit = new Mutex(true, "KriptoIzleme_TekKopya", out bool ilk))
            {
                if (!ilk)  // ikinci kez açılırsa yenisini başlatma, açık olanı öne getir
                {
                    Yerel.PostMessage((IntPtr)Yerel.HWND_BROADCAST, Yerel.WM_GOSTER, IntPtr.Zero, IntPtr.Zero);
                    return;
                }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new AnaPencere());
            }
        }
    }

    static class Yerel
    {
        public const int HWND_BROADCAST = 0xffff, WM_HOTKEY = 0x0312, MOD_ALT = 0x1, MOD_NOREPEAT = 0x4000;
        public static readonly int WM_GOSTER = RegisterWindowMessage("KriptoIzleme_Goster");
        [DllImport("user32")] public static extern bool PostMessage(IntPtr h, int msg, IntPtr w, IntPtr l);
        [DllImport("user32", CharSet = CharSet.Unicode)] public static extern int RegisterWindowMessage(string ad);
        [DllImport("user32")] public static extern bool RegisterHotKey(IntPtr h, int id, int mod, int vk);
        [DllImport("user32")] public static extern bool UnregisterHotKey(IntPtr h, int id);
        [DllImport("user32")] public static extern bool SetForegroundWindow(IntPtr h);
    }

    class AnaPencere : Form
    {
        const int KISAYOL = 1;
        static readonly string Klasor = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "KriptoIzleme");
        static readonly string AyarDosyasi = Path.Combine(Klasor, "ayar.txt");

        readonly WebView2 web = new WebView2 { Dock = DockStyle.Fill };
        readonly NotifyIcon tepsi = new NotifyIcon();
        Ayarlar ayar = new Ayarlar();
        bool cikiliyor, tepsiUyarildi;

        public AnaPencere()
        {
            Text = "Kripto İzleme — Trading Desk";
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
            StartPosition = FormStartPosition.CenterScreen;
            Size = new Size(1280, 860);
            MinimumSize = new Size(420, 600);
            BackColor = Color.FromArgb(245, 247, 249);
            Controls.Add(web);
            try { ayar = Ayarlar.Coz(File.ReadAllText(AyarDosyasi)); } catch { }
            TepsiKur();
            Load += async (s, e) => await WebKur();
        }

        async System.Threading.Tasks.Task WebKur()
        {
            try
            {
                Directory.CreateDirectory(Klasor);
                // Ses tıklama beklemeden çalsın (Jarvis'in Gemini sesi); tema/talimatlar bu klasörde kalıcı.
                var ops = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
                var ortam = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Klasor, "WebView2"), ops);
                await web.EnsureCoreWebView2Async(ortam);
            }
            catch (Exception ex)
            {
                MessageBox.Show("WebView2 başlatılamadı: " + ex.Message +
                    "\n\nMicrosoft Edge WebView2 Runtime kurulu olmalı (Windows 11'de hazır gelir).",
                    Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
                cikiliyor = true; Close(); return;
            }
            var c = web.CoreWebView2;
            var kokpit = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "kokpit");
            bool paket = File.Exists(Path.Combine(kokpit, "index.html"));
            if (paket)
                c.SetVirtualHostNameToFolderMapping("kokpit.invalid", kokpit, CoreWebView2HostResourceAccessKind.DenyCors);
            c.PermissionRequested += (s, e) =>
            {
                if (e.PermissionKind == CoreWebView2PermissionKind.Microphone)
                    e.State = Kurallar.MikrofonIzinli(e.Uri) ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny;
                else if (e.PermissionKind == CoreWebView2PermissionKind.Camera)
                    e.State = CoreWebView2PermissionState.Deny;
            };
            c.NewWindowRequested += (s, e) => { e.Handled = true; Tarayicida(e.Uri); };
            c.NavigationStarting += (s, e) =>
            {
                if (Kurallar.PencereIcinde(e.Uri)) return;
                e.Cancel = true; Tarayicida(e.Uri);
            };
            c.NavigationCompleted += (s, e) =>
            {
                if (e.IsSuccess || !Kurallar.PencereIcinde(c.Source) || c.Source.StartsWith("data:")) return;
                if (e.WebErrorStatus == CoreWebView2WebErrorStatus.OperationCanceled) return;
                if (paket && !c.Source.StartsWith(Kurallar.Yerel, StringComparison.OrdinalIgnoreCase))
                    c.Navigate(Kurallar.Yerel + "index.html");
                else c.NavigateToString(HataSayfasi);
            };
            TazeYukle();
        }

        DateTime yuklendi = DateTime.UtcNow;
        void TazeYukle()
        {
            yuklendi = DateTime.UtcNow;
            web.CoreWebView2?.Navigate(Kurallar.TazeAdres(DateTimeOffset.UtcNow.ToUnixTimeSeconds()));
        }

        const string HataSayfasi = "<!doctype html><meta charset=utf-8><body style=\"font-family:Segoe UI,sans-serif;" +
            "background:#f5f7f9;color:#0f172a;display:grid;place-items:center;height:100vh;margin:0\"><div style=text-align:center>" +
            "<h2>Panele ulaşılamadı</h2><p style=color:#64748b>İnternet bağlantını kontrol et. 30 saniye içinde kendim yeniden deneyeceğim.</p>" +
            "<button onclick=\"location.href='" + Kurallar.Adres + "?t='+Date.now()\" style=\"padding:10px 18px;border-radius:10px;border:1px solid #e6e9ee;" +
            "background:#fff;cursor:pointer;font:inherit\">Yeniden dene</button></div>" +
            "<script>setTimeout(()=>location.href='" + Kurallar.Adres + "?t='+Date.now(),30000)</script>";

        static void Tarayicida(string uri)
        {
            if (!Kurallar.TarayicidaAcilabilir(uri)) return;
            try { Process.Start(new ProcessStartInfo(uri) { UseShellExecute = true }); } catch { }
        }

        void TepsiKur()
        {
            tepsi.Icon = Icon ?? SystemIcons.Application;
            tepsi.Text = "Kripto İzleme (Alt+J)";
            var menu = new ContextMenuStrip();
            menu.Items.Add("Aç", null, (s, e) => Goster());
            menu.Items.Add("Yenile", null, (s, e) => { Goster(); TazeYukle(); });
            menu.Items.Add(new ToolStripSeparator());
            var kapat = new ToolStripMenuItem("Kapatınca tepside beklesin") { CheckOnClick = true, Checked = ayar.KapatincaTepside };
            kapat.CheckedChanged += (s, e) => { ayar.KapatincaTepside = kapat.Checked; AyarKaydet(); };
            var kucult = new ToolStripMenuItem("Küçültünce tepsiye insin") { CheckOnClick = true, Checked = ayar.KucultunceTepside };
            kucult.CheckedChanged += (s, e) => { ayar.KucultunceTepside = kucult.Checked; AyarKaydet(); };
            menu.Items.Add(kapat);
            menu.Items.Add(kucult);
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("Çık", null, (s, e) => { cikiliyor = true; Close(); });
            tepsi.ContextMenuStrip = menu;
            tepsi.MouseClick += (s, e) => { if (e.Button == MouseButtons.Left) Goster(); };
            tepsi.Visible = true;
        }

        void AyarKaydet()
        {
            try { Directory.CreateDirectory(Klasor); File.WriteAllText(AyarDosyasi, ayar.Yaz()); } catch { }
        }

        void Goster()
        {
            if (!Visible) Show();
            if (DateTime.UtcNow - yuklendi > TimeSpan.FromHours(3)) TazeYukle();  // uzun süre tepside kaldıysa en yeni paneli getir
            if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
            Activate(); BringToFront();
            Yerel.SetForegroundWindow(Handle);
            web.Focus();
        }

        void TepsiyeIn()
        {
            Hide();
            if (tepsiUyarildi) return;
            tepsiUyarildi = true;
            tepsi.ShowBalloonTip(3000, "Kripto İzleme", "Tepside çalışıyor. Açmak için simgeye tıkla ya da Alt+J'ye bas.", ToolTipIcon.Info);
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            if (!Yerel.RegisterHotKey(Handle, KISAYOL, Yerel.MOD_ALT | Yerel.MOD_NOREPEAT, (int)Keys.J))
                BeginInvoke((Action)(() => tepsi.ShowBalloonTip(4000, "Kripto İzleme",
                    "Alt+J başka bir program tarafından kullanılıyor; pencereyi tepsi simgesinden açabilirsin.", ToolTipIcon.Warning)));
        }

        protected override void OnHandleDestroyed(EventArgs e)
        {
            Yerel.UnregisterHotKey(Handle, KISAYOL);
            base.OnHandleDestroyed(e);
        }

        protected override void WndProc(ref Message m)
        {
            if ((m.Msg == Yerel.WM_HOTKEY && (int)m.WParam == KISAYOL) || m.Msg == Yerel.WM_GOSTER) { Goster(); return; }
            base.WndProc(ref m);
        }

        protected override void OnResize(EventArgs e)
        {
            base.OnResize(e);
            if (WindowState == FormWindowState.Minimized && ayar.KucultunceTepside) TepsiyeIn();
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (!cikiliyor && e.CloseReason == CloseReason.UserClosing && ayar.KapatincaTepside)
            {
                e.Cancel = true; TepsiyeIn(); return;
            }
            tepsi.Visible = false;
            base.OnFormClosing(e);
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) { tepsi.Dispose(); web.Dispose(); }
            base.Dispose(disposing);
        }
    }
}


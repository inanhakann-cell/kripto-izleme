using System;
using System.Collections.Generic;

namespace KriptoIzleme
{
    /// <summary>Saf kurallar: hangi adres pencerede açılır, kime mikrofon izni verilir, ayar dosyası biçimi.</summary>
    public static class Kurallar
    {
        public const string Adres = "https://inanhakann-cell.github.io/kripto-izleme/";

        public const string Yerel = "https://kokpit.invalid/";

        static bool PanelAdresi(string uri) =>
            uri != null && uri.StartsWith(Adres, StringComparison.OrdinalIgnoreCase);

        /// <summary>Önbelleği atlayan adres: panel güncellemesi programda hemen görünür (GitHub Pages 10 dk önbellek tutar).</summary>
        public static string TazeAdres(long damga) => Adres + "?t=" + damga;

        /// <summary>Mikrofon yalnız panelin kökenine (https + inanhakann-cell.github.io) verilir; WebView2 izin isteğinde
        /// yalnız kökeni gönderebildiği için yol değil alan adı karşılaştırılır. Başka hiçbir siteye verilmez.</summary>
        public static bool MikrofonIzinli(string uri) =>
            Uri.TryCreate(uri, UriKind.Absolute, out var u) && u.Scheme == Uri.UriSchemeHttps &&
            string.Equals(u.Host, "inanhakann-cell.github.io", StringComparison.OrdinalIgnoreCase) && u.IsDefaultPort;

        /// <summary>Panel sayfası ve iç hata sayfası pencerede kalır; diğer her şey varsayılan tarayıcıya gider.</summary>
        public static bool PencereIcinde(string uri) =>
            PanelAdresi(uri) || (uri != null && (uri.StartsWith(Yerel, StringComparison.OrdinalIgnoreCase) || uri.StartsWith("data:") || uri == "about:blank"));

        /// <summary>Tarayıcıya yalnız http(s) adresleri gönderilir (dosya/komut açtırılamaz).</summary>
        public static bool TarayicidaAcilabilir(string uri) =>
            Uri.TryCreate(uri, UriKind.Absolute, out var u) && (u.Scheme == Uri.UriSchemeHttps || u.Scheme == Uri.UriSchemeHttp);
    }

    public class Ayarlar
    {
        public bool KapatincaTepside = true;
        public bool KucultunceTepside = false;

        public string Yaz() => $"kapatinca_tepside={(KapatincaTepside ? 1 : 0)}\nkucultunce_tepside={(KucultunceTepside ? 1 : 0)}\n";

        public static Ayarlar Coz(string metin)
        {
            var a = new Ayarlar();
            var d = new Dictionary<string, string>();
            foreach (var satir in (metin ?? "").Split('\n'))
            {
                var i = satir.IndexOf('=');
                if (i > 0) d[satir.Substring(0, i).Trim()] = satir.Substring(i + 1).Trim();
            }
            if (d.TryGetValue("kapatinca_tepside", out var k)) a.KapatincaTepside = k != "0";
            if (d.TryGetValue("kucultunce_tepside", out var m)) a.KucultunceTepside = m == "1";
            return a;
        }
    }
}


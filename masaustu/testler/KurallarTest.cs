using KriptoIzleme;
using Xunit;

public class KurallarTest
{
    [Fact]
    public void YerelPaket()
    {
        Assert.True(Kurallar.PencereIcinde(Kurallar.Yerel + "index.html"));
        Assert.False(Kurallar.PencereIcinde("https://kokpit.invalid.example/"));
        Assert.False(Kurallar.MikrofonIzinli(Kurallar.Yerel));
    }

    [Theory]
    [InlineData("https://inanhakann-cell.github.io/kripto-izleme/", true)]
    [InlineData("https://inanhakann-cell.github.io/kripto-izleme/index.html?x=1", true)]
    [InlineData("https://inanhakann-cell.github.io/", true)]
    [InlineData("https://inanhakann-cell.github.io", true)]
    [InlineData("https://baskasi.github.io/kripto-izleme/", false)]
    [InlineData("https://inanhakann-cell.github.io.kotu.com/kripto-izleme/", false)]
    [InlineData("https://kotu.com/https://inanhakann-cell.github.io/", false)]
    [InlineData("http://inanhakann-cell.github.io/kripto-izleme/", false)]
    [InlineData("https://borsa-asistan-bot.onrender.com/jarvis/sor", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void Mikrofon_yalniz_panel_adresine(string uri, bool beklenen)
        => Assert.Equal(beklenen, Kurallar.MikrofonIzinli(uri));

    [Theory]
    [InlineData("https://inanhakann-cell.github.io/kripto-izleme/", true)]
    [InlineData("data:text/html;charset=utf-8,hata", true)]
    [InlineData("about:blank", true)]
    [InlineData("https://github.com/inanhakann-cell/kripto-izleme", false)]
    [InlineData("https://www.binance.com/", false)]
    public void Pencere_ici_gezinme(string uri, bool beklenen)
        => Assert.Equal(beklenen, Kurallar.PencereIcinde(uri));

    [Theory]
    [InlineData("https://www.binance.com/", true)]
    [InlineData("http://ornek.com", true)]
    [InlineData("file:///C:/Windows/system32/calc.exe", false)]
    [InlineData("javascript:alert(1)", false)]
    [InlineData("ms-settings:privacy", false)]
    public void Tarayicida_acilabilir(string uri, bool beklenen)
        => Assert.Equal(beklenen, Kurallar.TarayicidaAcilabilir(uri));

    [Fact]
    public void Ayar_okuma_yazma_gidis_donus()
    {
        var a = new Ayarlar { KapatincaTepside = false, KucultunceTepside = true };
        var b = Ayarlar.Coz(a.Yaz());
        Assert.False(b.KapatincaTepside);
        Assert.True(b.KucultunceTepside);
    }

    [Fact]
    public void Bos_ya_da_bozuk_ayar_varsayilan()
    {
        var b = Ayarlar.Coz("bozuk\nsatir=");
        Assert.True(b.KapatincaTepside);
        Assert.False(b.KucultunceTepside);
        Assert.True(Ayarlar.Coz(null).KapatincaTepside);
    }
}

public class TazeAdresTest
{
    [Fact]
    public void Taze_adres_onbellegi_atlar_ve_pencerede_kalir()
    {
        var a = Kurallar.TazeAdres(123456);
        Assert.Equal(Kurallar.Adres + "?t=123456", a);
        Assert.True(Kurallar.PencereIcinde(a));
        Assert.True(Kurallar.MikrofonIzinli(a));
        Assert.NotEqual(Kurallar.TazeAdres(1), Kurallar.TazeAdres(2));
    }
}


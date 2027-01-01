// Brand;Model;Generation;years;body;style;L,W,H,wheelbase (cm);trim:hp/Nm/kg/drive/gears/fuel+cyl/vmax/0-100 | ...
// gears: 5M 6A 7S(dual clutch) C(CVT) 1E(single speed). fuel: B petrol D diesel E electric H hybrid. Published figures, rounded.
const RAW = `
Tofaş;Şahin;131;1988-2002;sedan;box;426,164,140,249;1.6:83/126/980/R/5M/B4/155/14.5|S 1.6 ie:84/130/1010/R/5M/B4/160/13.8
Tofaş;Doğan;131;1981-2002;sedan;box;428,165,140,249;SLX 1.6:90/130/1020/R/5M/B4/160/13.2|L 1.6:83/126/1000/R/5M/B4/155/14.5
Tofaş;Kartal;131;1981-2002;wagon;box;425,165,142,249;SLX 1.6:90/130/1060/R/5M/B4/155/14
Tofaş;Murat 124;124;1971-1977;classic;box;404,162,142,242;1.2:60/87/880/R/4M/B4/140/19
Anadol;A1;I;1966-1975;classic;box;438,165,142,256;1.2:50/80/850/R/4M/B4/125/22|1.3:58/92/870/R/4M/B4/130/20
Anadol;STC-16;I;1973-1975;classic;wedge;398,164,128,228;1.6:68/116/920/R/4M/B4/165/15
TOGG;T10X;I;2023-;suv;mod;460,189,168,289;V1 RWD Standart:218/350/1985/R/1E/E/185/7.8|V2 RWD Uzun Menzil:218/350/2126/R/1E/E/185/7.8|V2 4More:435/700/2280/4/1E/E/185/4.8
TOGG;T10F;I;2025-;sedan;mod;483,189,151,289;V1 RWD:218/350/2000/R/1E/E/185/7.2|V2 4More:435/700/2250/4/1E/E/185/4.1
Renault;12 Toros;I;1971-2000;classic;box;434,162,144,244;TS 1.3:60/95/900/F/4M/B4/140/17|Toros 1.4:70/108/940/F/5M/B4/150/15
Renault;9 Broadway;I;1985-2000;sedan;box;413,163,141,248;1.4:80/108/870/F/5M/B4/160/13.5
Renault;19;I;1988-2000;hatch;round;416,170,141,254;1.6 RTi:90/135/980/F/5M/B4/175/12|16V:137/161/1085/F/5M/B4/212/8.2
Renault;Clio;IV;2012-2019;hatch;round;406,173,145,259;1.2 Joy:75/107/1055/F/5M/B4/167/15.4|1.5 dCi:90/220/1135/F/5M/D4/180/11.7|R.S. 200 EDC:200/240/1279/F/6S/B4/230/6.7
Renault;Clio;V;2019-;hatch;mod;405,180,144,258;1.0 TCe:90/160/1088/F/6M/B3/180/12.2|1.3 TCe EDC:140/260/1158/F/7S/B4/205/9.0|E-Tech 145:145/205/1238/F/4A/H4/180/9.3
Renault;Megane;IV Sedan;2016-;sedan;mod;463,181,144,271;1.3 TCe EDC:140/240/1330/F/7S/B4/205/9.5|1.5 Blue dCi:115/260/1387/F/6M/D4/190/11.0
Renault;Megane R.S.;IV;2018-2023;hatch;mod;437,187,144,267;280:280/390/1407/F/6M/B4/255/5.8|Trophy-R:300/400/1306/F/6M/B4/262/5.4
Renault;Symbol;III;2013-2021;sedan;round;435,173,152,263;1.5 dCi:90/220/1123/F/5M/D4/175/11.9|0.9 TCe:90/140/1085/F/5M/B3/175/11.1
Renault;5 E-Tech;I;2024-;hatch;mod;392,177,150,254;120 hp:120/225/1372/F/1E/E/150/9.0|150 hp:150/245/1449/F/1E/E/150/8.0
Renault;Austral;I;2022-;suv;mod;451,183,162,267;1.3 mHEV:160/270/1486/F/CC/B4/174/9.7|E-Tech 200:200/410/1517/F/4A/H3/175/8.4
Dacia;Duster;II;2018-2024;suv;mod;434,180,169,267;1.5 dCi 4x4:115/260/1395/4/6M/D4/175/12.1|1.3 TCe EDC:150/250/1310/F/6S/B4/199/9.7
Dacia;Duster;III;2024-;suv;mod;434,181,166,266;1.2 TCe 4x4:130/230/1455/4/6M/B3/174/11.0|Hybrid 140:140/205/1379/F/4A/H4/160/10.1
Dacia;Sandero Stepway;III;2021-;hatch;mod;410,185,154,260;1.0 TCe:90/160/1120/F/6M/B3/172/12.0
Fiat;Egea;356 Sedan;2015-;sedan;mod;453,179,150,264;1.4 Fire:95/127/1150/F/6M/B4/185/12.3|1.6 Multijet:130/320/1310/F/6M/D4/207/9.6|1.5 Hybrid DCT:130/240/1330/F/7S/H4/206/8.6
Fiat;Egea Cross;356;2020-;suv;mod;439,180,156,264;1.4 Fire:95/127/1220/F/6M/B4/180/12.9|1.6 Multijet:130/320/1365/F/6M/D4/197/9.9
Fiat;500;312;2007-2024;hatch;round;357,163,149,230;1.2:69/102/865/F/5M/B4/160/12.9|0.9 TwinAir:85/145/930/F/5M/B2/173/11.0
Fiat;500e;332;2020-;hatch;round;363,168,153,232;42 kWh:118/220/1290/F/1E/E/150/9.0
Fiat;Doblo;263;2010-2022;van;mod;439,183,185,276;1.3 Multijet:95/200/1395/F/5M/D4/160/15.4|1.6 Multijet:120/320/1450/F/6M/D4/177/11.4
Fiat;Uno;146;1983-1995;hatch;box;364,155,143,236;70 S:69/106/750/F/5M/B4/165/11.5|Turbo ie:118/161/925/F/5M/B4/204/7.7
Abarth;595;312;2012-2023;hatch;round;366,163,149,230;Competizione:180/250/1045/F/5M/B4/225/6.7
Volkswagen;Golf;Mk2;1983-1992;hatch;box;399,167,142,248;1.6:75/125/910/F/5M/B4/165/13|GTI 16V:139/168/960/F/5M/B4/208/8.0
Volkswagen;Golf;Mk7;2012-2019;hatch;mod;426,180,145,264;1.6 TDI:115/250/1301/F/7S/D4/198/10.5|GTI:230/350/1351/F/6S/B4/248/6.4|R:310/400/1476/4/7S/B4/250/4.6
Volkswagen;Golf;Mk8;2020-;hatch;mod;428,179,146,264;1.5 eTSI:150/250/1340/F/7S/B4/224/8.5|GTI:265/370/1444/F/7S/B4/250/5.9|R:333/420/1551/4/7S/B4/270/4.6
Volkswagen;Passat;B8;2014-2023;sedan;mod;477,183,146,279;1.6 TDI:120/250/1445/F/7S/D4/206/10.8|2.0 TDI:150/340/1505/F/7S/D4/218/8.7|2.0 BiTDI 4Motion:240/500/1721/4/7S/D4/240/6.1
Volkswagen;Polo;Mk6;2017-;hatch;mod;405,175,146,255;1.0 TSI:95/175/1145/F/7S/B3/187/10.8|GTI:207/320/1286/F/7S/B4/240/6.5
Volkswagen;Jetta;Mk6;2010-2018;sedan;mod;464,178,148,265;1.2 TSI:105/175/1302/F/7S/B4/190/10.9|1.6 TDI:105/250/1395/F/7S/D4/190/11.7
Volkswagen;Tiguan;II;2016-2023;suv;mod;449,184,167,268;1.5 TSI:150/250/1490/F/7S/B4/202/9.2|2.0 TDI 4Motion:190/400/1673/4/7S/D4/212/7.9|R:320/420/1746/4/7S/B4/250/4.9
Volkswagen;T-Roc;I;2017-;suv;mod;424,182,157,259;1.5 TSI:150/250/1330/F/7S/B4/205/8.3|R:300/400/1575/4/7S/B4/250/4.9
Volkswagen;Beetle;Type 1;1950-2003;classic;round;407,155,150,240;1300:44/87/820/R/4M/B4/125/23|1600:50/108/870/R/4M/B4/135/18
Volkswagen;Amarok;II;2023-;pickup;mod;535,191,188,327;2.0 TDI 4x4:205/500/2200/4/10A/D4/180/10.5|3.0 V6 TDI:240/600/2340/4/10A/D6/180/8.8
Volkswagen;ID.4;I;2021-;suv;mod;458,185,164,277;Pro:204/310/2124/R/1E/E/160/8.5|GTX:299/460/2224/4/1E/E/180/6.2
Volkswagen;Transporter;T6;2015-2024;van;mod;490,190,199,300;2.0 TDI:150/340/2044/F/7S/D4/182/12.9
Audi;A3;8Y Sedan;2020-;sedan;mod;450,182,143,264;35 TFSI:150/250/1395/F/7S/B4/232/8.4|S3:310/400/1535/4/7S/B4/250/4.8|RS3:400/500/1575/4/7S/B5/290/3.8
Audi;A4;B9;2015-2024;sedan;mod;476,185,143,282;40 TDI:204/400/1610/F/7S/D4/246/7.1|S4 TDI:347/700/1825/4/8A/D6/250/4.8
Audi;A6;C8;2018-;sedan;mod;494,189,146,292;40 TDI:204/400/1680/F/7S/D4/246/8.1|55 TFSI quattro:340/500/1760/4/7S/B6/250/5.1
Audi;RS6 Avant;C8;2019-;wagon;mod;500,195,149,293;4.0 TFSI:600/800/2150/4/8A/B8/280/3.6|performance:630/850/2090/4/8A/B8/305/3.4
Audi;Q7;4M;2015-;suv;mod;506,197,174,299;50 TDI:286/600/2165/4/8A/D6/241/6.3|SQ7:507/770/2265/4/8A/B8/250/4.1
Audi;R8;4S;2015-2023;super;wedge;443,194,124,265;V10 RWD:540/540/1590/R/7S/B10/320/3.7|V10 plus:610/560/1555/4/7S/B10/330/3.2
Audi;TT;8S;2014-2023;coupe;round;419,183,135,251;45 TFSI:245/370/1365/F/7S/B4/250/5.9|RS:400/480/1450/4/7S/B5/250/3.7
Audi;quattro;B2;1980-1991;coupe;box;440,172,134,252;2.1 Turbo:200/285/1290/4/5M/B5/222/7.1|Sport 20V:306/350/1298/4/5M/B5/250/4.8
Audi;e-tron GT;J1;2021-;sedan;wedge;499,196,140,290;quattro:476/630/2276/4/2E/E/245/4.1|RS:598/830/2347/4/2E/E/250/3.3
BMW;3 Serisi;E30;1982-1994;sedan;box;432,164,138,257;316i:102/140/1065/R/5M/B4/182/12.1|325i:170/222/1180/R/5M/B6/217/8.3
BMW;M3;E30;1986-1991;coupe;box;435,168,137,256;2.3:200/240/1165/R/5M/B4/235/6.7
BMW;3 Serisi;E36;1990-2000;sedan;round;443,170,139,270;318i:115/168/1175/R/5M/B4/201/11.3|328i:193/280/1320/R/5M/B6/236/7.3
BMW;3 Serisi;E46;1998-2006;sedan;round;447,174,142,273;320d:150/330/1375/R/5M/D4/221/8.9|330i:231/300/1430/R/6M/B6/250/6.5
BMW;M3;E46;2000-2006;coupe;round;449,178,137,273;3.2:343/365/1495/R/6M/B6/250/5.2|CSL:360/370/1385/R/6S/B6/250/4.9
BMW;M3;E92;2007-2013;coupe;round;462,180,142,276;4.0 V8:420/400/1580/R/6M/B8/250/4.8|GTS:450/440/1530/R/7S/B8/305/4.4
BMW;3 Serisi;F30;2012-2018;sedan;mod;463,181,143,281;316i:136/220/1350/R/8A/B4/210/9.2|320d:184/380/1420/R/8A/D4/230/7.4|335i:306/400/1520/R/8A/B6/250/5.1
BMW;3 Serisi;G20;2019-;sedan;mod;471,183,144,285;320i:170/250/1465/R/8A/B4/235/7.7|320d xDrive:190/400/1595/4/8A/D4/233/6.9|M340i xDrive:374/500/1670/4/8A/B6/250/4.4
BMW;M3;G80;2021-;sedan;mod;479,190,143,286;M3 6MT:480/550/1700/R/6M/B6/290/4.2|Competition xDrive:530/650/1780/4/8A/B6/290/3.5|CS:550/650/1765/4/8A/B6/302/3.4
BMW;M4;G82;2021-;coupe;mod;479,189,139,286;Competition:510/650/1725/R/8A/B6/290/3.9|CSL:550/650/1625/R/8A/B6/307/3.7
BMW;M2;G87;2023-;coupe;mod;458,189,140,275;6MT:480/600/1700/R/6M/B6/285/4.2|8AT:480/600/1725/R/8A/B6/285/4.0
BMW;5 Serisi;E39;1995-2003;sedan;round;478,180,144,283;520i:150/190/1485/R/5M/B6/220/10.2|540i:286/440/1660/R/6M/B8/250/6.2
BMW;M5;E39;1998-2003;sedan;round;478,180,143,283;4.9:400/500/1795/R/6M/B8/250/5.3
BMW;5 Serisi;G30;2017-2023;sedan;mod;494,187,148,298;520i:170/250/1605/R/8A/B4/230/8.1|520d:190/400/1635/R/8A/D4/235/7.5|540i xDrive:340/450/1745/4/8A/B6/250/4.8
BMW;M5;F90;2018-2023;sedan;mod;497,190,147,298;Competition:625/750/1950/4/8A/B8/305/3.3|CS:635/750/1825/4/8A/B8/305/3.0
BMW;5 Serisi;G60;2023-;sedan;mod;506,190,152,300;520i:208/330/1725/R/8A/B4/230/7.5|i5 eDrive40:340/430/2205/R/1E/E/193/6.0|i5 M60:601/820/2380/4/1E/E/230/3.8
BMW;X5;G05;2018-;suv;mod;494,200,175,298;xDrive30d:286/650/2110/4/8A/D6/235/6.1|M Competition:625/750/2310/4/8A/B8/290/3.8
BMW;i4;G26;2021-;sedan;mod;478,185,145,286;eDrive40:340/430/2125/R/1E/E/190/5.7|M50:544/795/2290/4/1E/E/225/3.9
BMW;i8;I12;2014-2020;super;wedge;469,194,129,280;1.5 PHEV:374/570/1535/4/6A/H3/250/4.4
BMW;Z4;G29;2018-;convertible;mod;432,186,130,247;sDrive20i:197/320/1405/R/8A/B4/240/6.6|M40i:340/500/1535/R/8A/B6/250/4.5
BMW;M1;E26;1978-1981;super;wedge;436,182,114,256;3.5:277/330/1300/R/5M/B6/262/5.6
Mercedes-Benz;190 E;W201;1982-1993;sedan;box;442,168,138,266;1.8:109/150/1150/R/5M/B4/185/12.3|2.5-16 Evo II:235/245/1340/R/5M/B4/250/7.1
Mercedes-Benz;E Serisi;W124;1984-1995;sedan;box;474,174,143,280;200 E:118/172/1300/R/5M/B4/195/12.2|500 E:326/480/1700/R/4A/B8/250/5.9
Mercedes-Benz;C Serisi;W205;2014-2021;sedan;mod;469,181,144,284;C 180:156/250/1425/R/9A/B4/225/8.2|C 200 d:160/360/1480/R/9A/D4/226/7.9|C 63 S AMG:510/700/1655/R/9A/B8/290/4.0
Mercedes-Benz;C Serisi;W206;2021-;sedan;mod;475,182,144,287;C 200 4MATIC:204/300/1680/4/9A/B4/241/7.1|C 220 d:200/440/1755/R/9A/D4/245/7.3|C 63 S E Performance:680/1020/2111/4/9A/H4/280/3.4
Mercedes-Benz;E Serisi;W213;2016-2023;sedan;mod;492,185,147,294;E 200:184/300/1575/R/9A/B4/240/7.7|E 220 d:194/400/1605/R/9A/D4/240/7.3|E 63 S AMG:612/850/1880/4/9A/B8/300/3.4
Mercedes-Benz;S Serisi;W223;2020-;sedan;mod;529,195,150,322;S 400 d:330/700/2070/4/9A/D6/250/5.4|S 580:503/700/2065/4/9A/B8/250/4.4
Mercedes-Benz;A Serisi;W177;2018-;hatch;mod;442,180,144,273;A 180:136/200/1375/F/7S/B4/215/8.8|A 45 S AMG:421/500/1635/4/8S/B4/270/3.9
Mercedes-Benz;CLA;C118;2019-;sedan;mod;469,183,144,273;CLA 200:163/250/1395/F/7S/B4/229/8.2|CLA 45 S:421/500/1675/4/8S/B4/270/4.0
Mercedes-Benz;G Serisi;W463;2018-2024;suv;box;482,193,197,289;G 400 d:330/700/2489/4/9A/D6/210/6.4|G 63 AMG:585/850/2560/4/9A/B8/220/4.5
Mercedes-AMG;GT;C190;2014-2021;coupe;round;455,194,129,263;GT S:522/670/1645/R/7S/B8/310/3.8|GT R:585/700/1630/R/7S/B8/318/3.6|Black Series:730/800/1615/R/7S/B8/325/3.2
Mercedes-Benz;300 SL Gullwing;W198;1954-1957;classic;round;452,179,130,240;3.0:215/274/1295/R/4M/B6/235/8.8
Mercedes-Benz;SLS AMG;C197;2010-2014;super;round;464,194,126,268;6.2 V8:571/650/1620/R/7S/B8/317/3.8
Mercedes-Benz;EQS;V297;2021-;sedan;mod;522,193,151,321;450+:333/565/2480/R/1E/E/210/6.2|AMG 53:658/950/2655/4/1E/E/220/3.8
Mercedes-Benz;Vito;W447;2014-;van;mod;514,193,191,320;116 CDI:163/380/1950/R/9A/D4/192/11.4
Mercedes-AMG;ONE;I;2022-;hyper;wedge;476,201,126,272;1.6 V6 PHEV:1063/900/1695/4/7S/H6/352/2.9
Opel;Astra;J;2009-2015;hatch;round;442,181,151,268;1.4 Turbo:140/200/1393/F/6M/B4/202/9.9|OPC:280/400/1475/F/6M/B4/250/6.0
Opel;Astra;L;2021-;hatch;mod;437,186,144,267;1.2 Turbo:130/230/1341/F/8A/B3/210/9.7|GSe:225/360/1703/F/8A/H4/235/7.5
Opel;Corsa;F;2019-;hatch;mod;406,177,143,254;1.2 Turbo:100/205/1090/F/6M/B3/194/9.9|Corsa-e:136/260/1455/F/1E/E/150/8.1
Opel;Vectra;B;1995-2002;sedan;round;450,171,142,264;1.6 16V:100/148/1215/F/5M/B4/188/12.5|2.0 DI:82/185/1290/F/5M/D4/175/15
Ford;Focus;Mk4;2018-;hatch;mod;438,183,145,270;1.5 EcoBlue:120/300/1369/F/8A/D4/193/10.3|1.0 mHEV:125/210/1338/F/7S/B3/198/9.9|ST:280/420/1433/F/6M/B4/250/5.7
Ford;Focus RS;Mk3;2016-2018;hatch;mod;439,182,147,265;2.3 EcoBoost:350/470/1524/4/6M/B4/266/4.7
Ford;Fiesta;Mk7;2008-2017;hatch;round;395,172,148,249;1.25:82/114/1030/F/5M/B4/168/13.3|1.4 TDCi:70/160/1050/F/5M/D4/165/14.8|ST:182/240/1088/F/6M/B4/220/6.9
Ford;Escort;Mk4;1986-1990;hatch;box;402,164,140,240;1.3:60/100/830/F/5M/B4/153/16|RS Turbo:132/180/1017/F/5M/B4/200/8.2
Ford;Taunus;TC3;1979-1994;classic;box;438,170,136,258;1.6 GL:72/118/1055/R/4M/B4/155/14.8|2.0 GTS:101/153/1120/R/4M/B4/173/11
Ford;Mustang;I Fastback;1965-1968;classic;round;461,173,130,274;289 V8:225/414/1320/R/4M/B8/190/8.3|GT390:325/579/1440/R/4M/B8/200/6.3
Ford;Mustang;S550;2015-2023;coupe;mod;478,192,138,272;2.3 EcoBoost:290/440/1655/R/6M/B4/233/5.8|GT 5.0:450/529/1743/R/6M/B8/250/4.6|Shelby GT500:771/847/1897/R/7S/B8/290/3.5
Ford;Mustang Mach-E;I;2020-;suv;mod;471,188,162,298;RWD:294/430/2085/R/1E/E/180/6.2|GT:487/860/2273/4/1E/E/200/3.7
Ford;GT;II;2017-2022;super;wedge;478,200,111,271;3.5 EcoBoost:656/746/1385/R/7S/B6/347/3.0
Ford;GT40;Mk I;1964-1969;classic;wedge;418,178,103,241;4.7 V8:335/447/908/R/5M/B8/290/4.5
Ford;Ranger;T6.2;2022-;pickup;mod;537,192,188,327;2.0 BiTurbo 4x4:210/500/2276/4/10A/D4/180/10.5|Raptor V6:292/491/2454/4/10A/B6/180/7.9
Ford;F-150;XIV;2020-;pickup;mod;589,203,196,369;3.5 EcoBoost:405/678/2250/4/10A/B6/180/5.8|Raptor R:710/868/2695/4/10A/B8/180/3.9
Ford;Transit Custom;I;2012-2023;van;mod;497,199,200,293;2.0 EcoBlue:130/385/2000/F/6M/D4/170/13
Peugeot;206;I;1998-2012;hatch;round;384,165,143,244;1.4:75/120/950/F/5M/B4/170/13.1|RC:177/202/1100/F/5M/B4/220/7.4
Peugeot;208;II;2019-;hatch;mod;406,175,143,254;1.2 PureTech:100/205/1090/F/6M/B3/188/9.9|e-208:136/260/1455/F/1E/E/150/8.1
Peugeot;308;III;2021-;hatch;mod;437,185,144,268;1.2 PureTech:130/230/1288/F/8A/B3/210/9.7|1.5 BlueHDi:130/300/1378/F/8A/D4/207/10.6
Peugeot;3008;II;2016-2023;suv;mod;445,184,162,268;1.2 PureTech:130/230/1320/F/8A/B3/188/10.8|1.5 BlueHDi:130/300/1426/F/8A/D4/192/11.5
Peugeot;405;I;1987-1997;sedan;box;441,172,141,267;1.9 GR:110/161/1070/F/5M/B4/190/10.2|Mi16:160/180/1110/F/5M/B4/220/8.6
Peugeot;508;II;2018-;sedan;mod;475,186,140,279;1.5 BlueHDi:130/300/1420/F/8A/D4/208/10.0|PSE:360/520/1850/4/8A/H4/250/5.2
Citroën;C3;III;2016-2024;hatch;round;400,175,149,254;1.2 PureTech:83/118/1055/F/5M/B3/169/13.1
Citroën;C4;III;2020-;hatch;mod;436,180,153,267;1.2 PureTech:130/230/1247/F/8A/B3/200/9.4|ë-C4:136/260/1541/F/1E/E/150/9.7
Citroën;C-Elysée;I;2012-2022;sedan;round;443,175,147,265;1.6 HDi:92/230/1165/F/5M/D4/180/11.2
Citroën;DS;ID/DS;1955-1975;classic;round;487,180,147,313;DS 21:109/174/1280/F/4M/B4/175/14
Citroën;2CV;AZ;1948-1990;classic;round;383,148,160,240;6:29/39/600/F/4M/B2/115/32
Toyota;Corolla;E210 Sedan;2019-;sedan;mod;463,178,144,270;1.5:125/153/1290/F/CC/B3/187/11.8|1.8 Hybrid:140/185/1400/F/CC/H4/180/9.2
Toyota;Corolla;E120;2000-2007;sedan;round;441,171,148,260;1.4 VVT-i:97/130/1120/F/5M/B4/185/12|1.6 VVT-i:110/150/1150/F/5M/B4/190/10.2
Toyota;GR Yaris;XP210;2020-;hatch;mod;400,181,146,256;1.6T Circuit:261/360/1280/4/6M/B3/230/5.5|Gen2:280/390/1280/4/6M/B3/230/5.2
Toyota;GR Supra;A90;2019-;coupe;round;438,185,129,247;2.0:258/400/1395/R/8A/B4/250/5.2|3.0:340/500/1495/R/8A/B6/250/4.3|3.0 6MT:340/500/1502/R/6M/B6/250/4.6
Toyota;Supra;A80;1993-2002;coupe;round;452,181,127,255;RZ 2JZ-GTE:330/441/1510/R/6M/B6/250/4.9|SZ:225/284/1430/R/5M/B6/230/7
Toyota;GR86;ZN8;2021-;coupe;mod;427,178,131,258;2.4:234/250/1270/R/6M/B4/226/6.3
Toyota;AE86 Trueno;E80;1983-1987;coupe;box;421,163,134,240;GT-Apex 1.6:130/149/940/R/5M/B4/195/8.5
Toyota;RAV4;XA50;2018-;suv;mod;460,186,169,269;2.5 Hybrid AWD:222/221/1665/4/CC/H4/180/8.1
Toyota;Hilux;AN120;2015-;pickup;mod;533,186,182,309;2.4 D-4D:150/400/2080/4/6A/D4/170/12.8|2.8 GR Sport:204/500/2170/4/6A/D4/175/10.7
Toyota;Land Cruiser;J300;2021-;suv;mod;498,198,193,285;3.3 D:309/700/2540/4/10A/D6/210/6.9
Toyota;C-HR;II;2023-;suv;mod;436,183,156,264;1.8 Hybrid:140/185/1430/F/CC/H4/170/10.2
Lexus;LFA;LF10;2010-2012;super;wedge;451,190,122,261;4.8 V10:560/480/1480/R/6S/B10/325/3.7
Lexus;IS;XE30;2013-;sedan;mod;467,181,143,280;300h:223/221/1620/R/CC/H4/200/8.3|IS 500:479/535/1745/R/8A/B8/250/4.6
Honda;Civic;FE;2021-;sedan;mod;467,180,142,274;1.5 VTEC Turbo:182/240/1338/F/CC/B4/210/8.4|e:HEV:184/315/1464/F/CC/H4/180/7.9
Honda;Civic Type R;FL5;2022-;hatch;mod;460,189,141,274;2.0 VTEC Turbo:329/420/1430/F/6M/B4/275/5.4
Honda;Civic;FC5;2016-2021;sedan;mod;463,180,142,270;1.6 i-VTEC Eco:125/152/1260/F/CC/B4/200/10.9|RS 1.5T:182/220/1320/F/CC/B4/210/7.8
Honda;Civic;EK;1995-2000;hatch;round;418,170,138,262;1.4i:90/125/1010/F/5M/B4/178/11.5|Type R EK9:185/160/1040/F/5M/B4/225/6.7
Honda;NSX;NA1;1990-2005;super;wedge;441,181,117,253;3.0 V6:274/284/1370/R/5M/B6/270/5.7|Type R:280/294/1230/R/5M/B6/270/5.1
Honda;NSX;NC1;2016-2022;super;wedge;447,194,122,263;SH-AWD:581/646/1776/4/9S/H6/308/3.3|Type S:610/667/1763/4/9S/H6/308/2.9
Honda;S2000;AP2;1999-2009;convertible;wedge;412,175,128,240;2.0 VTEC:240/208/1260/R/6M/B4/241/6.2
Honda;Integra Type R;DC2;1995-2001;coupe;round;438,170,132,257;1.8 VTEC:190/178/1101/F/5M/B4/233/6.5
Honda;HR-V;III;2021-;suv;mod;434,179,158,261;e:HEV:131/253/1380/F/CC/H4/170/10.6
Nissan;GT-R;R35;2007-2024;coupe;wedge;471,190,137,278;Premium:570/637/1752/4/6S/B6/315/2.8|Nismo:600/652/1720/4/6S/B6/315/2.5
Nissan;Skyline GT-R;R34;1999-2002;coupe;box;460,179,136,267;V-Spec II:280/392/1560/4/6M/B6/250/4.9
Nissan;Skyline GT-R;R32;1989-1994;coupe;box;455,176,134,262;RB26DETT:280/368/1430/4/5M/B6/250/5.2
Nissan;370Z;Z34;2009-2020;coupe;round;425,185,132,255;3.7 V6:328/363/1496/R/6M/B6/250/5.3|Nismo:344/371/1496/R/6M/B6/250/5.2
Nissan;Z;RZ34;2022-;coupe;mod;438,184,132,255;3.0T:405/475/1590/R/6M/B6/250/4.5
Nissan;Silvia;S15;1999-2002;coupe;round;445,170,129,253;Spec-R:250/275/1240/R/6M/B4/235/5.5
Nissan;Qashqai;J12;2021-;suv;mod;443,184,163,267;1.3 DIG-T:158/270/1420/F/CC/B4/199/9.2|e-Power:190/330/1612/F/1E/H3/170/7.9
Nissan;Micra;K12;2002-2010;hatch;round;372,166,154,243;1.2:80/110/920/F/5M/B4/167/13.9
Nissan;Navara;D23;2015-2022;pickup;mod;530,185,181,315;2.3 dCi 4x4:190/450/2100/4/7A/D4/180/10.8
Mazda;MX-5;ND;2015-;convertible;mod;392,174,123,231;1.5:132/152/975/R/6M/B4/204/8.3|2.0:184/205/1030/R/6M/B4/219/6.5
Mazda;MX-5;NA;1989-1997;convertible;round;395,168,123,227;1.6:115/135/940/R/5M/B4/195/8.8
Mazda;RX-7;FD3S;1992-2002;coupe;round;430,176,123,243;Type RS:280/314/1280/R/5M/B2/250/5.3
Mazda;3;BP;2019-;hatch;mod;446,180,144,273;2.0 e-Skyactiv G:122/213/1350/F/6M/B4/197/10.4|e-Skyactiv X:186/240/1395/F/6M/B4/216/8.1
Mazda;CX-5;KF;2017-;suv;mod;455,184,168,270;2.0:165/213/1420/F/6A/B4/187/10.3
Mitsubishi;Lancer Evolution;IX;2005-2007;sedan;box;449,177,145,263;GSR:280/392/1410/4/6M/B4/250/4.9
Mitsubishi;Lancer Evolution;X;2007-2016;sedan;mod;454,181,148,265;MR SST:295/366/1590/4/6S/B4/242/6.3
Mitsubishi;L200;VI;2019-;pickup;mod;531,182,178,300;2.2 DI-D:150/400/1945/4/6A/D4/171/12.2
Subaru;Impreza WRX STI;GD;2000-2007;sedan;round;447,174,144,254;2.5:280/392/1495/4/6M/B4/255/5.4
Subaru;WRX STI;VA;2014-2021;sedan;mod;460,180,148,265;2.5:300/407/1507/4/6M/B4/255/5.2
Subaru;BRZ;ZC6;2012-2020;coupe;mod;424,178,132,257;2.0:200/205/1230/R/6M/B4/226/7.6
Subaru;Forester;SK;2018-;suv;mod;463,182,173,267;e-Boxer:150/194/1664/4/CC/H4/188/11.8
Suzuki;Swift;ZC33S;2017-;hatch;round;389,174,150,245;1.2 Hybrid:83/107/925/F/5M/H4/180/12.2|Sport 1.4T:140/230/975/F/6M/B4/210/8.1
Suzuki;Jimny;JB74;2018-;suv;box;365,165,172,225;1.5 AllGrip:102/130/1135/4/5M/B4/145/12.8
Suzuki;Vitara;LY;2015-;suv;mod;418,178,161,250;1.4 Boosterjet AllGrip:129/235/1245/4/6M/B4/190/10.2
Hyundai;i20;BC3;2020-;hatch;mod;404,178,145,258;1.4 MPI:100/134/1040/F/6A/B4/180/11.4|N 1.6T:204/275/1190/F/6M/B4/230/6.2
Hyundai;i30 N;PD;2017-;hatch;mod;434,180,145,265;Performance:280/392/1419/F/8S/B4/250/5.4
Hyundai;Accent;RB;2011-2018;sedan;round;437,170,145,257;1.6 CRDi:136/260/1140/F/6M/D4/190/10.2|1.4:100/134/1060/F/5M/B4/185/12
Hyundai;Accent;X3;1994-1999;sedan;round;412,162,140,240;1.5 GLS:90/131/970/F/5M/B4/174/12.2
Hyundai;Tucson;NX4;2020-;suv;mod;450,187,165,268;1.6 T-GDI:180/265/1540/4/7S/B4/201/9.0|1.6 Hybrid:230/350/1615/F/6A/H4/193/8.0
Hyundai;Elantra N;CN7;2021-;sedan;mod;468,183,142,272;2.0T:280/392/1450/F/8S/B4/250/5.3
Hyundai;Ioniq 5;NE;2021-;suv;mod;464,189,161,300;Long Range RWD:229/350/1905/R/1E/E/185/7.3|N:650/770/2200/4/1E/E/260/3.4
Kia;Ceed;CD;2018-;hatch;mod;431,180,145,265;1.5 T-GDI:160/253/1290/F/7S/B4/208/8.6|GT:204/265/1386/F/7S/B4/230/7.5
Kia;Sportage;NQ5;2021-;suv;mod;452,187,165,268;1.6 T-GDI AWD:180/265/1600/4/7S/B4/201/8.8|1.6 CRDi:136/320/1615/F/7S/D4/180/11.4
Kia;Stinger;CK;2017-2023;sedan;mod;483,187,140,291;GT 3.3T:370/510/1855/4/8A/B6/270/5.4
Kia;EV6;CV;2021-;suv;mod;468,188,155,290;RWD:229/350/1985/R/1E/E/185/7.3|GT:585/740/2200/4/1E/E/260/3.5
Kia;Picanto;JA;2017-;hatch;round;360,160,149,240;1.0:67/96/840/F/5M/B3/161/13.8
Skoda;Octavia;Mk4;2020-;sedan;mod;469,183,147,268;1.5 TSI:150/250/1340/F/7S/B4/230/8.5|2.0 TDI:150/360/1455/F/7S/D4/227/8.7|RS:265/370/1445/F/7S/B4/250/6.4
Skoda;Superb;Mk3;2015-2023;sedan;mod;486,186,147,284;1.5 TSI:150/250/1430/F/7S/B4/220/9.2|2.0 TSI 4x4:280/350/1635/4/7S/B4/250/5.8
Skoda;Fabia;Mk4;2021-;hatch;mod;411,178,146,256;1.0 TSI:110/200/1165/F/7S/B3/205/9.9
Skoda;Favorit;781;1987-1995;hatch;box;382,162,142,245;135 L:58/94/840/F/5M/B4/150/17
Seat;Leon;Mk4;2020-;hatch;mod;437,180,146,268;1.5 eTSI:150/250/1361/F/7S/B4/221/8.4
Seat;Ibiza;6F;2017-;hatch;mod;406,178,144,256;1.0 TSI:115/200/1140/F/7S/B3/195/9.3
Cupra;Formentor;KM;2020-;suv;mod;445,184,151,268;1.5 TSI:150/250/1416/F/7S/B4/204/8.9|VZ5:390/480/1683/4/7S/B5/250/4.2
Volvo;S60;III;2018-;sedan;mod;476,185,143,287;B5:264/350/1690/F/8A/B4/180/6.7|Polestar Engineered:455/709/1998/4/8A/H4/180/4.6
Volvo;XC90;II;2014-;suv;mod;495,192,178,298;B5 AWD:249/360/2080/4/8A/B4/180/7.7|T8 Recharge:455/709/2297/4/8A/H4/180/5.3
Volvo;240;I;1974-1993;sedan;box;479,171,143,264;GL 2.3:114/185/1280/R/5M/B4/175/11.5
Volvo;EX30;I;2023-;suv;mod;423,184,155,265;Single Motor ER:272/343/1850/R/1E/E/180/5.3|Twin Performance:428/543/1960/4/1E/E/180/3.6
Alfa Romeo;Giulia;952;2016-;sedan;mod;464,186,144,282;2.0T Veloce:280/400/1520/4/8A/B4/240/5.2|Quadrifoglio:510/600/1620/R/8A/B6/307/3.9|GTAm:540/600/1580/R/8A/B6/300/3.6
Alfa Romeo;4C;960;2013-2020;super;round;399,186,118,238;1750 TBi:240/350/895/R/6S/B4/258/4.5
Alfa Romeo;Giulia Sprint GTA;105;1965-1969;classic;round;408,158,132,235;1600:115/142/745/R/5M/B4/185/8.5
Lancia;Delta Integrale;Evo II;1987-1994;hatch;box;390,177,137,248;HF 16V:215/314/1340/4/5M/B4/220/5.7
Lancia;Stratos;HF;1973-1978;classic;wedge;371,175,111,218;Stradale 2.4:190/226/980/R/5M/B6/232/6.0
Ferrari;F40;Tipo F120;1987-1992;super;wedge;436,197,112,245;2.9 V8 Biturbo:478/577/1250/R/5M/B8/324/4.1
Ferrari;F50;Tipo F130;1995-1997;super;round;448,199,112,258;4.7 V12:520/471/1230/R/6M/B12/325/3.8
Ferrari;Enzo;F140;2002-2004;hyper;wedge;470,204,115,265;6.0 V12:660/657/1365/R/6S/B12/350/3.6
Ferrari;LaFerrari;F150;2013-2018;hyper;wedge;470,199,112,265;6.3 V12 HY-KERS:963/900/1430/R/7S/H12/352/2.6
Ferrari;458 Italia;F142;2009-2015;super;round;453,194,121,265;4.5 V8:570/540/1485/R/7S/B8/325/3.4|Speciale:605/540/1395/R/7S/B8/325/3.0
Ferrari;488 GTB;F142M;2015-2019;super;round;457,195,121,265;3.9 V8:670/760/1475/R/7S/B8/330/3.0|Pista:720/770/1385/R/7S/B8/340/2.85
Ferrari;F8 Tributo;F142MFL;2019-2023;super;wedge;461,198,121,265;3.9 V8:720/770/1435/R/7S/B8/340/2.9
Ferrari;SF90 Stradale;F173;2019-;hyper;wedge;471,197,119,265;4.0 V8 PHEV:1000/800/1570/4/8S/H8/340/2.5
Ferrari;296 GTB;F171;2022-;super;round;457,196,119,260;3.0 V6 PHEV:830/740/1470/R/8S/H6/330/2.9
Ferrari;812 Superfast;F152M;2017-2022;super;round;466,197,128,272;6.5 V12:800/718/1630/R/7S/B12/340/2.9
Ferrari;250 GTO;I;1962-1964;classic;round;433,160,121,240;3.0 V12:300/294/880/R/5M/B12/280/5.4
Ferrari;Testarossa;F110;1984-1991;super;wedge;449,198,113,255;4.9 F12:390/490/1506/R/5M/B12/290/5.3
Lamborghini;Countach;LP400-5000;1974-1990;super;wedge;414,200,107,245;LP5000 QV:455/500/1490/R/5M/B12/295/4.9
Lamborghini;Miura;P400;1966-1973;classic;round;436,176,105,250;SV:385/400/1245/R/5M/B12/290/5.5
Lamborghini;Diablo;L147;1990-2001;super;wedge;446,204,110,265;VT 6.0:550/620/1625/4/5M/B12/330/3.9
Lamborghini;Murciélago;L140;2001-2010;super;wedge;461,206,114,267;LP640:640/660/1665/4/6M/B12/340/3.4
Lamborghini;Gallardo;L140;2003-2013;super;wedge;435,190,117,256;LP560-4:560/540/1410/4/6S/B10/325/3.7
Lamborghini;Aventador;LB834;2011-2022;hyper;wedge;478,203,114,270;LP700-4:700/690/1575/4/7S/B12/350/2.9|SVJ:770/720/1525/4/7S/B12/350/2.8
Lamborghini;Huracán;LB724;2014-2024;super;wedge;446,192,117,262;EVO:640/600/1422/4/7S/B10/325/2.9|STO:640/565/1339/R/7S/B10/310/3.0
Lamborghini;Revuelto;LB744;2023-;hyper;wedge;495,203,116,278;V12 HPEV:1015/725/1772/4/8S/H12/350/2.5
Lamborghini;Urus;I;2018-;suv;wedge;511,202,164,300;S:666/850/2197/4/8A/B8/305/3.5
Porsche;911;964;1989-1994;coupe;round;425,165,132,227;Carrera 2:250/310/1350/R/5M/B6/260/5.7
Porsche;911;993;1994-1998;coupe;round;425,174,131,227;Carrera:272/330/1370/R/6M/B6/270/5.6|Turbo:408/540/1500/4/6M/B6/290/4.5
Porsche;911;997;2004-2012;coupe;round;444,181,131,236;Carrera S:355/400/1420/R/6M/B6/293/4.8|GT3 RS 4.0:500/460/1360/R/6M/B6/310/3.9
Porsche;911;992;2019-;coupe;round;452,185,130,245;Carrera:385/450/1505/R/8S/B6/293/4.2|Turbo S:650/800/1640/4/8S/B6/330/2.7|GT3:510/470/1418/R/6M/B6/320/3.9|GT3 RS:525/465/1450/R/7S/B6/296/3.2
Porsche;930 Turbo;G;1975-1989;classic;round;429,178,131,227;3.3:300/430/1300/R/4M/B6/260/5.4
Porsche;718 Cayman;982;2016-;super;round;438,180,130,248;2.0T:300/380/1335/R/6M/B4/275/5.1|GT4:420/420/1420/R/6M/B6/304/4.4
Porsche;Taycan;Y1A;2019-;sedan;wedge;496,197,138,290;4S:530/640/2140/4/2E/E/250/4.0|Turbo S:761/1050/2295/4/2E/E/260/2.8
Porsche;Cayenne;E3;2018-;suv;round;492,198,170,290;3.0 V6:340/450/1985/4/8A/B6/245/6.2|Turbo GT:640/850/2220/4/8A/B8/300/3.3
Porsche;Macan;95B;2014-2024;suv;round;469,192,162,281;2.0T:265/400/1845/4/7S/B4/232/6.2|GTS:440/550/1960/4/7S/B6/272/4.5
Porsche;Panamera;971;2016-2023;sedan;round;505,194,142,295;4S:440/550/1870/4/8S/B6/295/4.3|Turbo S:630/820/2080/4/8S/B8/315/3.1
Porsche;918 Spyder;I;2013-2015;hyper;wedge;464,194,117,273;4.6 V8 PHEV:887/1280/1674/4/7S/H8/345/2.6
Porsche;Carrera GT;980;2004-2006;hyper;wedge;461,192,117,273;5.7 V10:612/590/1380/R/6M/B10/330/3.9
Porsche;959;I;1986-1993;super;round;426,184,128,227;2.85 Biturbo:450/500/1450/4/6M/B6/317/3.7
McLaren;F1;I;1992-1998;hyper;round;429,182,114,272;6.1 V12:627/651/1138/R/6M/B12/386/3.2
McLaren;P1;I;2013-2015;hyper;round;459,195,119,267;3.8 V8 Hybrid:916/900/1490/R/7S/H8/350/2.8
McLaren;720S;P14;2017-2022;super;round;454,193,120,267;4.0 V8:720/770/1419/R/7S/B8/341/2.9|765LT:765/800/1339/R/7S/B8/330/2.8
McLaren;Artura;P16;2022-;super;round;454,191,119,264;3.0 V6 PHEV:680/720/1498/R/8S/H6/330/3.0
McLaren;Senna;P15;2018-2019;hyper;wedge;474,196,123,267;4.0 V8:800/800/1374/R/7S/B8/340/2.8
Bugatti;Veyron;EB16.4;2005-2015;hyper;round;446,200,120,271;16.4:1001/1250/1888/4/7S/B16/407/2.5|Super Sport:1200/1500/1838/4/7S/B16/431/2.5
Bugatti;Chiron;I;2016-2024;hyper;round;454,204,121,271;Chiron:1500/1600/1995/4/7S/B16/420/2.4|Super Sport 300+:1600/1600/1950/4/7S/B16/490/2.4
Bugatti;EB110;GT;1991-1995;super;wedge;440,194,112,255;SS:603/650/1470/4/6M/B12/351/3.2
Koenigsegg;Agera RS;I;2015-2018;hyper;wedge;429,205,112,266;5.0 V8:1160/1280/1395/R/7S/B8/447/2.8
Koenigsegg;Jesko;I;2021-;hyper;wedge;461,203,121,270;Attack:1600/1500/1420/R/9S/B8/420/2.5
Koenigsegg;Gemera;I;2024-;hyper;wedge;498,199,130,300;TFG Hybrid:1700/3500/1850/4/1E/H3/400/1.9
Pagani;Zonda;C12;1999-2017;hyper;round;440,206,114,273;F:602/760/1230/R/6M/B12/345/3.6
Pagani;Huayra;I;2011-2018;hyper;round;461,204,117,280;6.0 V12:730/1000/1350/R/7S/B12/383/2.8
Rimac;Nevera;I;2021-;hyper;wedge;475,199,121,275;Nevera:1914/2360/2300/4/1E/E/412/1.85
Lotus;Elise;S3;2011-2021;convertible;round;382,172,112,230;1.6:136/160/876/R/6M/B4/204/6.5|Sport 220:220/250/904/R/6M/B4/233/4.6
Lotus;Evija;I;2023-;hyper;wedge;446,200,112,258;EV:2011/1704/1887/4/1E/E/350/2.8
Lotus;Emira;I;2021-;super;wedge;441,190,123,258;3.5 V6:405/420/1485/R/6M/B6/290/4.3
Aston Martin;DB5;I;1963-1965;classic;round;457,168,135,249;4.0:282/390/1502/R/5M/B6/233/8.1
Aston Martin;Vantage;VH2;2018-;coupe;round;447,194,127,270;4.0 V8:510/685/1630/R/8A/B8/314/3.6
Aston Martin;DB11;I;2016-2023;coupe;round;474,195,128,281;V12 AMR:639/700/1870/R/8A/B12/334/3.7
Aston Martin;Valkyrie;I;2021-;hyper;wedge;451,193,107,277;6.5 V12 Hybrid:1160/925/1355/R/7S/H12/402/2.5
Jaguar;E-Type;Series 1;1961-1968;classic;round;445,165,122,244;4.2:265/384/1315/R/4M/B6/241/7.1
Jaguar;F-Type;X152;2013-2024;coupe;round;447,192,131,262;P450:450/580/1660/R/8A/B8/285/4.6|R P575:575/700/1743/4/8A/B8/300/3.7
Jaguar;XJ220;I;1992-1994;super;round;493,222,115,264;3.5 V6 Biturbo:550/644/1470/R/5M/B6/341/3.9
Land Rover;Defender;L663;2019-;suv;box;502,200,197,302;110 D300:300/650/2323/4/8A/D6/191/7.0|90 V8:525/625/2471/4/8A/B8/240/5.2
Land Rover;Range Rover;L460;2021-;suv;mod;505,205,187,300;D350:350/700/2430/4/8A/D6/234/6.1|P530:530/750/2510/4/8A/B8/250/4.6
Land Rover;Range Rover Evoque;L551;2018-;suv;mod;437,190,165,268;D200:204/430/1891/4/9A/D4/213/8.5
Mini;Cooper;R50;2001-2006;hatch;round;363,169,141,247;S:163/210/1215/F/6M/B4/218/7.4
Mini;Cooper;F56;2014-2024;hatch;round;382,173,141,250;S:192/280/1235/F/7S/B4/235/6.7|JCW:231/320/1280/F/8A/B4/246/6.1
Mini;Classic;Mk1;1959-2000;classic;round;305,141,135,204;Cooper 1.3:61/91/690/F/4M/B4/148/12.3
Bentley;Continental GT;III;2018-;coupe;round;485,195,141,285;V8:550/770/2165/4/8S/B8/318/4.0|Speed W12:659/900/2273/4/8S/B12/335/3.6
Rolls-Royce;Phantom;VIII;2017-;sedan;box;576,202,165,355;6.75 V12:571/900/2560/R/8A/B12/250/5.3
Rolls-Royce;Spectre;I;2023-;coupe;mod;545,202,157,321;EV:585/900/2890/4/1E/E/250/4.5
Maserati;MC20;M240;2020-;super;round;467,197,122,270;Nettuno V6:630/730/1475/R/8S/B6/325/2.9
Maserati;Ghibli;M157;2013-2023;sedan;mod;497,195,146,300;S Q4:430/580/1870/4/8A/B6/286/4.7
Maserati;GranTurismo;M145;2007-2019;coupe;round;488,185,135,294;S 4.7:440/490/1880/R/6A/B8/295/5.0
Chevrolet;Corvette;C8;2020-;super;wedge;463,193,123,272;Stingray:495/637/1530/R/8S/B8/312/3.0|Z06:679/624/1561/R/8S/B8/314/2.7
Chevrolet;Corvette;C2 Sting Ray;1963-1967;classic;wedge;445,177,126,249;327:300/488/1430/R/4M/B8/200/6.1
Chevrolet;Camaro;VI;2016-2024;coupe;mod;478,190,135,281;SS 6.2:461/617/1685/R/6M/B8/290/4.2|ZL1:659/881/1770/R/10A/B8/318/3.5
Chevrolet;Camaro;I;1967-1969;classic;box;469,184,130,274;SS 396:375/563/1560/R/4M/B8/210/6.5
Chevrolet;Impala;III;1959-1960;classic;box;536,206,137,302;348 V8:250/482/1750/R/3A/B8/190/9.5
Chevrolet;Cruze;J300;2008-2016;sedan;mod;460,179,148,269;1.6:124/155/1310/F/5M/B4/185/12.5
Chevrolet;Silverado 1500;T1;2018-;pickup;mod;589,206,192,374;5.3 V8 4x4:360/519/2250/4/10A/B8/180/6.5
Dodge;Challenger;LC;2008-2023;coupe;box;502,192,145,295;R/T 5.7:380/556/1880/R/6M/B8/250/5.5|SRT Hellcat:717/881/2018/R/8A/B8/320/3.7|SRT Demon 170:1039/1281/1940/R/8A/B8/346/2.0
Dodge;Charger;B-Body;1968-1970;classic;box;528,195,135,297;R/T 440:380/651/1720/R/4M/B8/215/6.4
Dodge;Viper;VX I;2012-2017;super;round;446,194,125,251;8.4 V10 ACR:654/814/1540/R/6M/B10/285/3.5
RAM;1500;DT;2018-;pickup;mod;592,208,197,367;5.7 HEMI:401/556/2390/4/8A/B8/180/6.4|TRX:712/881/2880/4/8A/B8/190/4.0
Jeep;Wrangler;JL;2018-;suv;box;488,189,184,301;Rubicon 2.0T:272/400/2046/4/8A/B4/177/7.6
Jeep;Renegade;BU;2014-;suv;box;424,181,169,257;1.3 T4:150/270/1395/F/6S/B4/196/9.4
Tesla;Model 3;I;2017-;sedan;mod;472,185,144,288;RWD:283/420/1765/R/1E/E/201/6.1|Long Range:498/493/1828/4/1E/E/201/4.4|Performance:510/660/1847/4/1E/E/262/3.1
Tesla;Model Y;I;2020-;suv;mod;475,192,162,289;RWD:299/420/1909/R/1E/E/217/6.9|Long Range:514/493/1979/4/1E/E/217/5.0|Performance:534/660/1995/4/1E/E/250/3.7
Tesla;Model S;Palladium;2021-;sedan;mod;502,199,143,296;Long Range:670/850/2069/4/1E/E/240/3.2|Plaid:1020/1420/2162/4/1E/E/322/2.1
Tesla;Cybertruck;I;2023-;pickup;wedge;568,203,180,363;AWD:600/1000/2995/4/1E/E/180/4.3|Cyberbeast:845/1400/3104/4/1E/E/209/2.7
Lucid;Air;I;2021-;sedan;mod;498,194,141,296;Grand Touring:819/1200/2360/4/1E/E/270/3.2|Sapphire:1251/1939/2420/4/1E/E/330/2.0
Rivian;R1T;I;2021-;pickup;mod;551,202,186,345;Quad Motor:835/1231/3250/4/1E/E/200/3.0
BYD;Seal;I;2022-;sedan;mod;480,188,146,292;Design RWD:313/360/2055/R/1E/E/180/5.9|Excellence AWD:530/670/2185/4/1E/E/180/3.8
BYD;Atto 3;I;2022-;suv;mod;446,188,162,272;60 kWh:204/310/1750/F/1E/E/160/7.3
BYD;Yangwang U9;I;2024-;hyper;wedge;497,203,130,290;e4:1306/1680/2475/4/1E/E/309/2.4
MG;4;I;2022-;hatch;mod;429,184,150,271;Luxury 64 kWh:204/250/1685/R/1E/E/160/7.9|XPower:435/600/1800/4/1E/E/200/3.8
MG;ZS;II;2017-;suv;mod;432,181,165,259;1.0T:111/160/1290/F/6A/B3/180/12.4
Chery;Tiggo 8 Pro;I;2022-;suv;mod;472,186,175,271;1.6 TGDI:183/275/1550/F/7S/B4/195/9.4
Chery;Omoda 5;I;2022-;suv;mod;440,183,159,263;1.6 TGDI:183/275/1420/F/7S/B4/191/8.9
NIO;ET7;I;2022-;sedan;mod;510,199,151,306;100 kWh:653/850/2379/4/1E/E/200/3.8
Xiaomi;SU7;I;2024-;sedan;wedge;500,196,144,300;Max:673/838/2205/4/1E/E/265/2.8|Ultra:1548/1770/2360/4/1E/E/350/2.0
Zeekr;001;I;2021-;wagon;mod;497,200,156,301;Performance:544/686/2350/4/1E/E/200/3.8
Lada;Niva;2121;1977-;suv;box;374,168,164,220;1.7 4x4:83/129/1210/4/5M/B4/142/17
Lada;Samara;2108;1984-2013;hatch;box;401,165,134,246;1.5:70/106/920/F/5M/B4/155/13.5
Lada;Vesta;GFL;2015-;sedan;mod;441,176,150,264;1.6:106/148/1230/F/5M/B4/178/11.8
Lada;1200;2101;1970-1988;classic;box;404,161,144,242;1.2:60/87/955/R/4M/B4/140/20
Trabant;601;I;1963-1990;classic;box;355,151,144,202;S:26/54/615/F/4M/B2/108/35
DeLorean;DMC-12;I;1981-1983;classic;wedge;427,199,114,241;2.85 V6:132/220/1233/R/5M/B6/209/9.6
Tata;Nexon;I;2017-;suv;mod;399,180,161,250;1.2T:120/170/1237/F/6M/B3/180/12
Mahindra;Thar;II;2020-;suv;box;399,182,184,245;2.2 D 4x4:130/300/1750/4/6M/D4/155/13
Holden;Commodore;VF;2013-2017;sedan;mod;495,190,147,292;SS V 6.2:412/570/1793/R/6M/B8/250/4.9
Saab;900 Turbo;I;1978-1994;classic;round;469,169,142,252;16S:175/273/1310/F/5M/B4/210/8.9
Daewoo;Lanos;T100;1997-2002;sedan;round;424,168,143,252;1.5:86/130/1050/F/5M/B4/172/12.5
Daewoo;Nexia;I;1994-2008;sedan;round;448,166,139,252;1.5:75/123/970/F/5M/B4/163/12.5
Isuzu;D-Max;III;2019-;pickup;mod;527,187,179,313;1.9 D 4x4:163/360/2000/4/6A/D4/180/12.7
SsangYong;Torres;I;2022-;suv;box;470,189,171,268;1.5 T-GDI:163/280/1520/F/6A/B4/191/10.5
`;
const COUNTRY = { Tofaş: 'Türkiye', Anadol: 'Türkiye', TOGG: 'Türkiye', Renault: 'Fransa', Peugeot: 'Fransa', Citroën: 'Fransa', Bugatti: 'Fransa', Dacia: 'Romanya', Fiat: 'İtalya', Abarth: 'İtalya', 'Alfa Romeo': 'İtalya', Lancia: 'İtalya', Ferrari: 'İtalya', Lamborghini: 'İtalya', Pagani: 'İtalya', Maserati: 'İtalya', Volkswagen: 'Almanya', Audi: 'Almanya', BMW: 'Almanya', 'Mercedes-Benz': 'Almanya', 'Mercedes-AMG': 'Almanya', Opel: 'Almanya', Porsche: 'Almanya', Trabant: 'Almanya', Ford: 'ABD', Chevrolet: 'ABD', Dodge: 'ABD', RAM: 'ABD', Jeep: 'ABD', Tesla: 'ABD', Lucid: 'ABD', Rivian: 'ABD', DeLorean: 'ABD', Toyota: 'Japonya', Lexus: 'Japonya', Honda: 'Japonya', Nissan: 'Japonya', Mazda: 'Japonya', Mitsubishi: 'Japonya', Subaru: 'Japonya', Suzuki: 'Japonya', Isuzu: 'Japonya', Hyundai: 'Güney Kore', Kia: 'Güney Kore', Daewoo: 'Güney Kore', SsangYong: 'Güney Kore', Skoda: 'Çekya', Seat: 'İspanya', Cupra: 'İspanya', Volvo: 'İsveç', Koenigsegg: 'İsveç', Saab: 'İsveç', McLaren: 'Birleşik Krallık', Lotus: 'Birleşik Krallık', 'Aston Martin': 'Birleşik Krallık', Jaguar: 'Birleşik Krallık', 'Land Rover': 'Birleşik Krallık', Mini: 'Birleşik Krallık', Bentley: 'Birleşik Krallık', 'Rolls-Royce': 'Birleşik Krallık', MG: 'Çin', BYD: 'Çin', Chery: 'Çin', NIO: 'Çin', Xiaomi: 'Çin', Zeekr: 'Çin', Rimac: 'Hırvatistan', Lada: 'Rusya', Tata: 'Hindistan', Mahindra: 'Hindistan', Holden: 'Avustralya' };
export const BODY = { sedan: 'Sedan', hatch: 'Hatchback', suv: 'SUV', coupe: 'Spor / Coupe', super: 'Süper Spor', hyper: 'Hiper Otomobil', classic: 'Klasik', pickup: 'Pick-up', wagon: 'Station Wagon', van: 'Ticari / Van', convertible: 'Cabrio / Roadster' };
export const FUEL = { B: 'Benzin', D: 'Dizel', E: 'Elektrik', H: 'Hibrit' }, DRIVE = { F: 'Önden çekiş', R: 'Arkadan itiş', 4: 'Dört çeker' };
export function parseCars(raw, country = COUNTRY) {
  const out = []; for (const line of raw.trim().split('\n')) { if (!line.trim() || line[0] === '#') continue; const [brand, model, gen, years, body, style, dims, trims] = line.split(';'), [L, W, H, WB] = dims.split(',').map((v) => +v / 100), y0 = +years.slice(0, 4);
    for (const t of trims.split('|')) { const k = t.lastIndexOf(':'), name = t.slice(0, k), [hp, nm, kg, drive, g, f, vmax, acc] = t.slice(k + 1).split('/'); const tr = g === 'CC' ? 'C' : g.slice(-1), n = g === 'CC' ? 7 : parseInt(g); out.push({ id: `${brand} ${model} ${gen} ${name}`.toLowerCase().replace(/[^\p{L}\d]+/gu, '-'), brand, model, gen, years, y0, body, style, L, W, H, WB, trim: name, hp: +hp, nm: +nm, kg: +kg, drive, gears: n, gbox: tr, fuel: f[0], cyl: +f.slice(1) || 0, vmax: +vmax, acc: +acc, country: country[brand] || '—' }); } } return out;
}
export const CARS = parseCars(RAW);
export const byId = new Map(CARS.map((c) => [c.id, c]));
export const fold = (s) => s.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const idx = new Map(); const hay = (c) => { let h = idx.get(c); if (!h) idx.set(c, (h = fold(`${c.brand} ${c.model} ${c.gen} ${c.trim} ${c.years} ${BODY[c.body]} ${FUEL[c.fuel]} ${c.country}`))); return h; };
export function searchCars(q, f = {}) { const w = fold(q || '').split(/\s+/).filter(Boolean); return CARS.filter((c) => (!f.body || c.body === f.body) && (!f.brand || c.brand === f.brand) && (!f.fuel || c.fuel === f.fuel) && w.every((t) => hay(c).includes(t))); }
// user expansion: same one-line format, validated, kept in the save file
export function addCars(text) { const n = parseCars(text); for (const c of n) { if (!c.brand || !c.model || !BODY[c.body] || ![c.L, c.W, c.H, c.WB, c.hp, c.nm, c.kg, c.vmax, c.gears].every((v) => v > 0 && Number.isFinite(v)) || !DRIVE[c.drive] || !FUEL[c.fuel]) throw new Error('Geçersiz satır: ' + c.brand + ' ' + c.model); } for (const c of n) if (!byId.has(c.id)) { CARS.push(c); byId.set(c.id, c); } return n.length; }
export function tuning(c) { // everything the physics / audio need, derived from published data
  const ev = c.fuel === 'E', dis = c.fuel === 'D', sport = ['super', 'hyper'].includes(c.body) || (c.hp / c.kg > .22), old = c.y0 < 1985;
  const red = ev ? 16000 : dis ? 4800 : old ? 5800 : c.cyl >= 10 ? 8600 : sport && c.cyl >= 6 ? 7600 : c.body === 'super' ? 8200 : c.hp / (c.nm || 1) > 1 ? 7800 : 6500;
  const idle = ev ? 0 : dis ? 820 : c.cyl >= 8 ? 700 : 850, wr = clamp(c.H * .1 + c.L * .035 + (c.body === 'suv' || c.body === 'pickup' ? .035 : 0) + (old ? -.02 : .012), .27, .41);
  const top = c.vmax / 3.6, n = c.gears, last = ev ? null : n >= 6 ? .8 : 1; let ratios, fd; if (n === 1 && !ev) ratios = null; // ratio spread gives the published top speed near peak power in the right gear
  const rpmTop = red * (dis ? .92 : .95), wv = top / wr, tot = (rpmTop * Math.PI / 30) / wv; // overall ratio at vmax
  if (ev) { ratios = n === 2 ? [1.9, 1] : [1]; fd = tot; } else if (n === 1) { ratios = [1]; fd = tot; } else { const topGear = n >= 7 ? n - 2 : n >= 6 ? n - 1 : n, g1 = tot * (n <= 4 ? 3.35 : n === 5 ? 3.9 : 4.1) * (c.vmax > 300 ? .82 : 1) * (dis ? .98 : 1); ratios = []; const k = (g1 / tot) ** (1 / Math.max(1, topGear - 1)); let r = g1; for (let i = 1; i <= n; i++) { if (i > topGear) r = ratios[i - 2] * .82; else if (i > 1) { const t = (i - 1) / (topGear - 1); r = g1 * (tot / g1) ** (t ** .88); } ratios.push(r); } fd = n <= 4 ? 3.9 : 3.6; ratios = ratios.map((v) => v / fd); }
  const A = c.W * c.H * .84, Crr = .0125, P = c.hp * 735.5 * .87, cdP = (P / top - c.kg * 9.81 * Crr) / (.5 * 1.2 * A * top * top), cd = clamp(cdP, .24, old ? .52 : .46);
  const df = c.body === 'hyper' ? 1.1 : c.body === 'super' ? .6 : sport ? .22 : .04, pw = c.hp / c.kg, mu = (c.body === 'suv' || c.body === 'pickup' || c.body === 'van' ? .95 : c.y0 < 1985 ? .86 : c.y0 < 1998 ? .95 : 1.02) + clamp((pw - .11) * 1.05, 0, .42);
  const mid = ['super', 'hyper'].includes(c.body), wf = mid ? .42 : c.brand === 'Porsche' && c.body === 'coupe' ? .39 : c.drive === 'F' ? .61 : ev ? .49 : .53;
  return { ev, dis, red, idle, wr, tw: clamp(.155 + c.hp / 5200 + (mid ? .05 : 0), .155, .335), ratios, rev: ev ? 1 : (ratios[0] || 3) * .95, fd, A, cd, Crr, df, mu, wf, cg: c.H * (c.body === 'suv' || c.body === 'van' || c.body === 'pickup' ? .385 : mid ? .36 : .375), sport, mid, old, elec: c.y0 >= 2005 || (c.y0 >= 1995 && c.kg > 1400), abs: c.y0 >= 1992, tank: ev ? clamp(c.kg * .037, 30, 110) : clamp(c.kg * .036, 32, 95), track: c.W * .845, turbo: c.fuel !== 'E' && c.nm / (c.hp || 1) > 1.28 && !old, susp: mid ? 2.6 : sport ? 2.1 : c.body === 'suv' || c.body === 'pickup' ? 1.45 : old ? 1.25 : 1.6 };
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

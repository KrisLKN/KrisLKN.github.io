"""Télécharge toutes les photos utiles à « L'Afrique depuis toujours », déjà nommées et rangées.

Lancer tout :       double-clic sur le fichier, ou   python telecharger_photos_afrique.py
Une partie :        python telecharger_photos_afrique.py personnes
                    (au choix : personnes, pays, etapes, royaumes, moments)
Moins de photos :   python telecharger_photos_afrique.py personnes 1    (une seule par sujet)
Un petit essai :    python telecharger_photos_afrique.py essai        (3 sujets de chaque)

Rien à installer : le script n'utilise que Python (3.8 ou plus).
Tout va dans le dossier « photos afrique », à côté du script :
    personnes/      Hubert Maga.jpg, Hubert Maga 2.jpg…
    pays/           Bénin 1.jpg…
    etapes/         Bénin, 1727, Ouidah et la traite 1.jpg…
    royaumes/       Empire du Mali 1.jpg…
    moments/        Le voyage de Mansa Moussa 1.jpg…
    a_verifier/     des personnes qui sont peut-être des homonymes : si c'est la bonne, déplace la photo dans « personnes », sinon efface-la
    credits.csv     auteur, licence et page de chaque photo (à afficher sur le site)
    sans_photo.csv  les sujets sans photo libre
    envoi/          les mêmes photos en fichiers zip de 25 Mo au plus, prêts à envoyer

Seules les photos sous licence libre sont gardées. Elles viennent de Wikipédia et de Wikimedia Commons.
Le script peut être arrêté (Ctrl+C) et relancé : il reprend où il en était.
"""
import csv, html, json, os, re, shutil, sys, time, unicodedata, zipfile
import urllib.error, urllib.parse, urllib.request
from pathlib import Path

DOSSIER = Path(__file__).resolve().parent / "photos afrique"
COMBIEN = {"personnes": 3, "pays": 8, "etapes": 3, "royaumes": 4, "moments": 5}            # photos par sujet, au plus
LARGEUR = {"personnes": 500, "pays": 960, "etapes": 960, "royaumes": 960, "moments": 960}  # en pixels (Wikimedia accepte 250, 330, 500, 960, 1280)
PAUSE = 1.0     # secondes entre deux téléchargements, pour rester poli avec Wikimedia
AGENT = "AfriqueDepuisToujours/1.0 (https://github.com/KrisLKN; projet etudiant)"

# Des mots qui doivent apparaître au début de la page : sinon, c'est peut-être un homonyme
PAYS = {
    "DZ": "algéri alger", "AO": "angola", "BJ": "bénin dahom", "BW": "botswana bechuana", "BF": "burkin haute-volta volta", "BI": "burund", "CV": "cap-ver", "CM": "cameroun", "CF": "centrafri oubangui",
    "TD": "tchad", "KM": "comor", "CG": "congo", "CD": "congo zaïr", "CI": "ivoir", "DJ": "djibout", "EG": "égypt", "GQ": "équato", "ER": "érythr", "SZ": "swazi eswatin", "ET": "éthiop", "GA": "gabon",
    "GM": "gambi", "GH": "ghan côte-de-l'or", "GN": "guinée guinéen", "GW": "bissau", "KE": "kenya kényan", "LS": "lesotho basotho", "LR": "liberi libéri", "LY": "liby", "MG": "malgach madagascar", "MW": "malawi nyas",
    "ML": "mali", "MR": "maurita", "MU": "mauric", "MA": "maroc", "MZ": "mozambi", "NA": "namibi", "NE": "niger nigér", "NG": "nigeri nigéri", "RW": "rwand", "ST": "são tomé sao tomé santom", "SN": "sénégal",
    "SC": "seychell", "SL": "sierra", "SO": "somali", "ZA": "sud-afri afrique du sud", "SS": "soudan", "SD": "soudan", "TZ": "tanza tanga zanzib", "TG": "togo", "TN": "tunis", "UG": "ougand", "ZM": "zambi rhodési",
    "ZW": "zimbabw rhodési",
}
NOMS_PAYS = {
    "DZ": "Algérie", "AO": "Angola", "BJ": "Bénin", "BW": "Botswana", "BF": "Burkina Faso", "BI": "Burundi", "CV": "Cap-Vert", "CM": "Cameroun", "CF": "République centrafricaine",
    "TD": "Tchad", "KM": "Comores", "CG": "République du Congo", "CD": "République démocratique du Congo", "CI": "Côte d'Ivoire", "DJ": "Djibouti", "EG": "Égypte", "GQ": "Guinée équatoriale", "ER": "Érythrée",
    "SZ": "Eswatini", "ET": "Éthiopie", "GA": "Gabon", "GM": "Gambie", "GH": "Ghana", "GN": "Guinée", "GW": "Guinée-Bissau", "KE": "Kenya", "LS": "Lesotho",
    "LR": "Liberia", "LY": "Libye", "MG": "Madagascar", "MW": "Malawi", "ML": "Mali", "MR": "Mauritanie", "MU": "Maurice", "MA": "Maroc", "MZ": "Mozambique",
    "NA": "Namibie", "NE": "Niger", "NG": "Nigeria", "RW": "Rwanda", "ST": "São Tomé-et-Principe", "SN": "Sénégal", "SC": "Seychelles", "SL": "Sierra Leone", "SO": "Somalie",
    "ZA": "Afrique du Sud", "SS": "Soudan du Sud", "SD": "Soudan", "TZ": "Tanzanie", "TG": "Togo", "TN": "Tunisie", "UG": "Ouganda", "ZM": "Zambie", "ZW": "Zimbabwe",
}

# nom écrit sur le site | page Wikipédia à chercher (vide : la même) | pays (vide : personne connue hors d'un seul pays)
PERSONNES = """
Ahmed Ben Bella||DZ
Houari Boumédiène||DZ
Rabah Bitat||DZ
Chadli Bendjedid||DZ
Mohamed Boudiaf||DZ
Ali Kafi||DZ
Liamine Zéroual||DZ
Abdelaziz Bouteflika||DZ
Abdelkader Bensalah||DZ
Abdelmadjid Tebboune||DZ
Agostinho Neto||AO
José Eduardo dos Santos||AO
João Lourenço||AO
Hubert Maga||BJ
Christophe Soglo||BJ
Sourou-Migan Apithy|Sourou Migan Apithy|BJ
Alphonse Alley||BJ
Émile Derlin Zinsou||BJ
Paul-Émile de Souza||BJ
Justin Ahomadégbé|Justin Ahomadegbé|BJ
Mathieu Kérékou||BJ
Nicéphore Soglo||BJ
Thomas Boni Yayi||BJ
Patrice Talon||BJ
Romuald Wadagni||BJ
Seretse Khama||BW
Quett Masire||BW
Festus Mogae||BW
Ian Khama||BW
Mokgweetsi Masisi||BW
Duma Boko||BW
Maurice Yaméogo||BF
Sangoulé Lamizana||BF
Saye Zerbo||BF
Jean-Baptiste Ouédraogo||BF
Thomas Sankara||BF
Blaise Compaoré||BF
Michel Kafando||BF
Roch Marc Christian Kaboré||BF
Paul-Henri Sandaogo Damiba||BF
Ibrahim Traoré||BF
Mwambutsa IV||BI
Ntare V||BI
Michel Micombero||BI
Jean-Baptiste Bagaza||BI
Pierre Buyoya||BI
Melchior Ndadaye||BI
Sylvie Kinigi||BI
Cyprien Ntaryamira||BI
Sylvestre Ntibantunganya||BI
Domitien Ndayizeye||BI
Pierre Nkurunziza||BI
Évariste Ndayishimiye||BI
Aristides Pereira||CV
António Mascarenhas Monteiro||CV
Pedro Pires||CV
Jorge Carlos Fonseca||CV
José Maria Neves||CV
Ahmadou Ahidjo||CM
Paul Biya||CM
David Dacko||CF
Jean-Bedel Bokassa||CF
André Kolingba||CF
Ange-Félix Patassé||CF
François Bozizé||CF
Michel Djotodia||CF
Catherine Samba-Panza||CF
Faustin-Archange Touadéra||CF
François Tombalbaye||TD
Félix Malloum||TD
Goukouni Oueddei||TD
Hissène Habré||TD
Idriss Déby||TD
Mahamat Idriss Déby||TD
Ahmed Abdallah||KM
Saïd Mohamed Jaffar||KM
Ali Soilih||KM
Saïd Mohamed Djohar||KM
Mohamed Taki Abdoulkarim||KM
Tadjidine Ben Saïd Massounde|Tadjidine ben Saïd Massounde|KM
Azali Assoumani||KM
Ahmed Abdallah Sambi||KM
Ikililou Dhoinine||KM
Fulbert Youlou||CG
Alphonse Massamba-Débat||CG
Marien Ngouabi||CG
Joachim Yhombi-Opango||CG
Denis Sassou-Nguesso||CG
Pascal Lissouba||CG
Joseph Kasa-Vubu||CD
Mobutu Sese Seko||CD
Laurent-Désiré Kabila||CD
Joseph Kabila||CD
Félix Tshisekedi||CD
Félix Houphouët-Boigny||CI
Henri Konan Bédié||CI
Robert Guéï||CI
Laurent Gbagbo||CI
Alassane Ouattara||CI
Hassan Gouled Aptidon||DJ
Ismaïl Omar Guelleh||DJ
Fouad Ier||EG
Farouk|Farouk (roi d'Égypte)|EG
Mohammed Naguib||EG
Gamal Abdel Nasser||EG
Anouar el-Sadate||EG
Hosni Moubarak||EG
Mohamed Hussein Tantaoui|Mohamed Hussein Tantawi|EG
Mohamed Morsi||EG
Adli Mansour||EG
Abdel Fattah al-Sissi||EG
Francisco Macías Nguema||GQ
Teodoro Obiang Nguema||GQ
Isaias Afwerki||ER
Sobhuza II||SZ
Dzeliwe||SZ
Ntfombi||SZ
Mswati III||SZ
Haïlé Sélassié||ET
Tafari Benti||ET
Mengistu Haïlé Mariam||ET
Meles Zenawi||ET
Haile Mariam Dessalegn||ET
Abiy Ahmed||ET
Léon Mba||GA
Omar Bongo||GA
Rose Francine Rogombé||GA
Ali Bongo||GA
Brice Oligui Nguema||GA
Dawda Jawara||GM
Yahya Jammeh||GM
Adama Barrow||GM
Kwame Nkrumah||GH
Joseph Ankrah||GH
Akwasi Afrifa||GH
Kofi Busia|Kofi Abrefa Busia|GH
Ignatius Acheampong||GH
Fred Akuffo||GH
Jerry Rawlings||GH
Hilla Limann||GH
John Kufuor||GH
John Atta Mills||GH
John Mahama||GH
Nana Akufo-Addo||GH
Ahmed Sékou Touré||GN
Louis Lansana Béavogui||GN
Lansana Conté||GN
Moussa Dadis Camara||GN
Sékouba Konaté||GN
Alpha Condé||GN
Mamadi Doumbouya||GN
Luís Cabral||GW
João Bernardo Vieira||GW
Malam Bacai Sanhá||GW
Kumba Ialá||GW
Henrique Rosa||GW
Raimundo Pereira||GW
Manuel Serifo Nhamadjo||GW
José Mário Vaz||GW
Umaro Sissoco Embaló||GW
Horta N'Tam||GW
Jomo Kenyatta||KE
Daniel arap Moi||KE
Mwai Kibaki||KE
Uhuru Kenyatta||KE
William Ruto||KE
Leabua Jonathan||LS
Justin Lekhanya||LS
Elias Ramaema||LS
Ntsu Mokhehle||LS
Pakalitha Mosisili||LS
Tom Thabane||LS
Moeketsi Majoro||LS
Sam Matekane||LS
Joseph Jenkins Roberts||LR
Stephen Allen Benson||LR
Daniel Bashiel Warner||LR
James Spriggs Payne||LR
Edward James Roye||LR
James Skivring Smith||LR
Anthony W. Gardiner||LR
Alfred Francis Russell||LR
Hilary R. W. Johnson||LR
Joseph James Cheeseman||LR
William D. Coleman||LR
Garretson W. Gibson||LR
Arthur Barclay||LR
Daniel Edward Howard||LR
Charles D. B. King||LR
Edwin Barclay||LR
William Tubman||LR
William Tolbert||LR
Samuel Doe||LR
Amos Sawyer||LR
Charles Taylor|Charles Taylor (Liberia)|LR
Moses Blah||LR
Gyude Bryant||LR
Ellen Johnson Sirleaf||LR
George Weah||LR
Joseph Boakai||LR
Idris Ier de Libye|Idris Ier (roi de Libye)|LY
Mouammar Kadhafi||LY
Moustafa Abdel Jalil||LY
Mohamed Youssef el-Megaryef||LY
Nouri Bousahmein||LY
Fayez el-Sarraj||LY
Khalifa Haftar||LY
Mohamed el-Menfi|Mohammed el-Menfi|LY
Philibert Tsiranana||MG
Gabriel Ramanantsoa||MG
Richard Ratsimandrava||MG
Gilles Andriamahazo||MG
Didier Ratsiraka||MG
Albert Zafy||MG
Norbert Ratsirahonana||MG
Marc Ravalomanana||MG
Andry Rajoelina||MG
Hery Rajaonarimampianina||MG
Rivo Rakotovao||MG
Michael Randrianirina||MG
Hastings Kamuzu Banda||MW
Bakili Muluzi||MW
Bingu wa Mutharika||MW
Joyce Banda||MW
Peter Mutharika||MW
Lazarus Chakwera||MW
Modibo Keïta|Modibo Keïta (1915-1977)|ML
Moussa Traoré||ML
Amadou Toumani Touré||ML
Alpha Oumar Konaré||ML
Dioncounda Traoré||ML
Ibrahim Boubacar Keïta||ML
Bah N'Daw||ML
Assimi Goïta||ML
Moktar Ould Daddah||MR
Moustapha Ould Mohamed Saleck||MR
Mohamed Mahmoud Ould Louly|Mohamed Mahmoud Ould Ahmed Louly|MR
Mohamed Khouna Ould Haidalla||MR
Maaouiya Ould Taya||MR
Ely Ould Mohamed Vall||MR
Sidi Ould Cheikh Abdallahi||MR
Mohamed Ould Abdel Aziz||MR
Mohamed Ould Ghazouani||MR
Seewoosagur Ramgoolam||MU
Anerood Jugnauth||MU
Navin Ramgoolam||MU
Paul Bérenger||MU
Pravind Jugnauth||MU
Mohammed V|Mohammed V (roi du Maroc)|MA
Hassan II||MA
Mohammed VI||MA
Samora Machel||MZ
Joaquim Chissano||MZ
Armando Guebuza||MZ
Filipe Nyusi||MZ
Daniel Chapo||MZ
Sam Nujoma||NA
Hifikepunye Pohamba||NA
Hage Geingob||NA
Nangolo Mbumba||NA
Netumbo Nandi-Ndaitwah||NA
Hamani Diori||NE
Seyni Kountché||NE
Ali Saibou||NE
Mahamane Ousmane||NE
Ibrahim Baré Maïnassara||NE
Daouda Malam Wanké||NE
Mamadou Tandja||NE
Salou Djibo||NE
Mahamadou Issoufou||NE
Mohamed Bazoum||NE
Abdourahamane Tiani||NE
Abubakar Tafawa Balewa||NG
Johnson Aguiyi-Ironsi||NG
Yakubu Gowon||NG
Murtala Muhammed||NG
Olusegun Obasanjo||NG
Shehu Shagari||NG
Muhammadu Buhari||NG
Ibrahim Babangida||NG
Ernest Shonekan||NG
Sani Abacha||NG
Abdulsalami Abubakar||NG
Umaru Yar'Adua||NG
Goodluck Jonathan||NG
Bola Tinubu||NG
Grégoire Kayibanda||RW
Juvénal Habyarimana||RW
Théodore Sindikubwabo||RW
Pasteur Bizimungu||RW
Paul Kagame||RW
Manuel Pinto da Costa||ST
Miguel Trovoada||ST
Fradique de Menezes||ST
Evaristo Carvalho||ST
Carlos Vila Nova||ST
Léopold Sédar Senghor||SN
Abdou Diouf||SN
Abdoulaye Wade||SN
Macky Sall||SN
Bassirou Diomaye Faye||SN
James Mancham||SC
France-Albert René||SC
James Michel||SC
Danny Faure||SC
Wavel Ramkalawan||SC
Patrick Herminie||SC
Milton Margai||SL
Albert Margai||SL
Andrew Juxon-Smith||SL
Siaka Stevens||SL
Joseph Momoh||SL
Valentine Strasser||SL
Julius Maada Bio||SL
Ahmad Tejan Kabbah||SL
Johnny Paul Koroma||SL
Ernest Bai Koroma||SL
Aden Abdullah Osman Daar||SO
Abdirashid Ali Shermarke||SO
Siad Barré||SO
Abdiqasim Salad Hassan||SO
Abdullahi Yusuf Ahmed||SO
Sharif Sheikh Ahmed||SO
Hassan Sheikh Mohamud|Hassan Sheikh Mohamoud|SO
Mohamed Abdullahi Farmajo||SO
Louis Botha||ZA
Jan Smuts||ZA
James Hertzog|James Barry Munnik Hertzog|ZA
Daniel François Malan||ZA
Johannes Strijdom||ZA
Hendrik Verwoerd||ZA
John Vorster||ZA
Pieter Willem Botha||ZA
Frederik de Klerk||ZA
Nelson Mandela||
Thabo Mbeki||ZA
Kgalema Motlanthe||ZA
Jacob Zuma||ZA
Cyril Ramaphosa||ZA
Salva Kiir||SS
Ismaïl al-Azhari||SD
Abdallah Khalil||SD
Ibrahim Abboud||SD
Gaafar Nimeiry||SD
Abdel Rahman Swar al-Dahab||SD
Sadiq al-Mahdi||SD
Omar el-Béchir||SD
Abdel Fattah al-Burhan||SD
Julius Nyerere||TZ
Ali Hassan Mwinyi||TZ
Benjamin Mkapa||TZ
Jakaya Kikwete||TZ
John Magufuli||TZ
Samia Suluhu Hassan||TZ
Sylvanus Olympio||TG
Nicolas Grunitzky||TG
Kléber Dadjo||TG
Gnassingbé Eyadéma||TG
Faure Gnassingbé||TG
Habib Bourguiba||TN
Zine el-Abidine Ben Ali||TN
Fouad Mebazaa||TN
Moncef Marzouki||TN
Béji Caïd Essebsi||TN
Mohamed Ennaceur||TN
Kaïs Saïed||TN
Milton Obote||UG
Idi Amin Dada||UG
Yusuf Lule||UG
Godfrey Binaisa||UG
Paulo Muwanga||UG
Tito Okello||UG
Yoweri Museveni||UG
Kenneth Kaunda||ZM
Frederick Chiluba||ZM
Levy Mwanawasa||ZM
Rupiah Banda||ZM
Michael Sata||ZM
Guy Scott||ZM
Edgar Lungu||ZM
Hakainde Hichilema||ZM
Robert Mugabe||ZW
Emmerson Mnangagwa||ZW
Tahar Zbiri||DZ
Nito Alves||AO
Maurice Kouandété||BJ
Bob Denard||
Gilbert Diendéré||BF
Godefroid Niyombare||BI
Noël Milarew Odingar||TD
Pierre Kinganga||CG
Ange Diawara||CG
Patrice Lumumba||CD
Éric Lenge||CD
Christian Malanga||CD
Yacin Yabeh Galab||DJ
Atanasio Ndongo|Atanasio Ndong Miyone|GQ
Simon Mann||
Kukoi Samba Sanyang||GM
Ndure Cham||GM
Lamin Sanneh||GM
Ansumane Mané||GW
Veríssimo Correia Seabra||GW
Thomas Quiwonkpa||LR
Omar al-Meheishi||LY
Amadou Haya Sanogo||ML
Saleh Ould Hanenna||MR
Mohamed Oufkir||MA
Sani Saley Gourouza||NE
Chukwuma Kaduna Nzeogwu|Chukwuma Nzeogwu|NG
Bukar Suka Dimka||NG
Gideon Orkar||NG
Afonso dos Santos||ST
Fernando Pereira||ST
Mike Hoare||
David Lansana||SL
Hashem al-Atta||SD
Abdallah Hamdok||SD
Charles Arube||UG
Bazilio Olara-Okello|Bazilio Olara Okello|UG
Mwamba Luchembe||ZM
Steven Lungu|Steven Lungu (militaire)|ZM
Massinissa||DZ
Abdelkader|Abdelkader ibn Muhieddine|DZ
Jonas Savimbi||AO
Béhanzin||BJ
Louis Rwagasore||BI
Amílcar Cabral||
Ibrahim Njoya||CM
Ruben Um Nyobè||CM
Rabah||
Barthélemy Boganda||CF
Charles de Gaulle||
Félix Éboué||
Makoko Iloo Ier|Iloo Ier|CG
Pierre Savorgnan de Brazza||
Léopold II|Léopold II (roi des Belges)|
Samori Touré||
Teodoro Obiang Nguema Mbasogo||GQ
Benito Mussolini||
Denis Rapontchombo||GA
Yaa Asantewaa||GH
Wangari Maathai||KE
Moshoeshoe Ier||LS
Omar al-Mokhtar||LY
Andrianampoinimerina||MG
Ranavalona III||MG
John Chilembwe||MW
Soundiata Keïta||
El Hadj Oumar Tall||
Idris Ier du Maroc|Idris Ier|MA
Abdelkrim el-Khattabi||MA
Wole Soyinka||NG
Lat Dior||SN
Mohammed Abdullah Hassan||
Muhammad Ahmad, le Mahdi|Muhammad Ahmad ibn Abd Allah Al-Mahdi|SD
Mlapa III||TG
Cecil Rhodes||
Ian Smith||ZW
Bob Marley||
Khéops||
Ezana||
Mansa Moussa|Kanga Moussa|
Ibn Battûta||
Zheng He||
Afonso Ier du Kongo|Alphonse Ier (manikongo)|
Njinga|Njinga du Ndongo et du Matamba|
Ousmane dan Fodio||
Ménélik II||
Taytu Betul||
Riyad Mahrez||
Samir Nasri||
Sofiane Feghouli||
Islam Slimani||
Luca Zidane||
Miriam Makeba||
Khaled|Khaled (chanteur)|
DJ Snake||
Rachid Taha||
Souad Massi||
Warda El-Djazairia|Warda al-Jazairia|
Imane Khelif||
Isack Hadjar||
Noureddine Morceli||
Taoufik Makhloufi||
Sofia Boutella||
Rachid Bouchareb||
Lyna Khoudri||
Assia Djebar||
Yasmina Khadra||
Boualem Sansal||
Eduardo Camavinga||
Blaise Matuidi||
João Mário Eduardo|João Mário|
William Carvalho||
Manucho Gonçalves||
Bonga Kuenda|Bonga (musicien)|
Anselmo Ralph||
Titica||
Deolinda Kinzimba||
Neide Van-Dúnem||
João N'Tyamba||
Bruno Fernando||
Ricardo Teixeira|Ricardo Teixeira (pilote)|
Albertina Kassoma||
Pocas Pascoal||
Helena Morena|Helena Moreno|
José Eduardo Agualusa||
Pepetela||
Ana Paula Ribeiro Tavares||
Leila Lopes|Leila Lopes (Miss Univers)|
Maria Borges||
Stéphane Sessègnon||
Razak Omotoyossi||
Colin Dagba||
Rudy Gestede||
Steve Mounié||
Angélique Kidjo||
Ciara|Ciara (chanteuse)|
Ayra Starr||
Zeynab Habib||
Wally Badarou||
Lionel Loueke||
Isabelle Yacoubou||
Valériane Ayayi||
Odile Ahouanwanou||
Noélie Yarigo||
Djimon Hounsou||
Françoise Ellong||
Bella Agossou||
Florent Couao-Zotti||
Adélaïde Fassinou||
Agnès Agboton||
Romuald Hazoumè||
Georges Adéagbo||
Mylène Flicka||
Lionel Zinsou||
Mompati Thuma||
Katlego Kai Kolanyane-Kesupile||
Letsile Tebogo||
Amantle Montsho||
Nijel Amos||
Collen Kebinatshipi||
Connie Ferguson||
Marang Molosiwa||
Shona Ferguson||
Siyanda Mohutsiwa||
Mpule Kwelagobe||
Cg'ose Ntcox'o||
Malebogo Molefhe||
Elizabeth Mataka||
Alice Mogwe||
Linah Mohohlo||
Opha Pauline Dube||
Wilfried Sanou||
Bertrand Traoré||
Edmond Tapsoba||
Bakary Koné||
Charles Kaboré||
Marthe Koala||
Billy Yakuba Ouattara|Yakuba Ouattara|
Fulgence Ouedraogo||
Idrissa Ouédraogo|Idrissa Ouedraogo|
Gaston Kaboré||
Apolline Traoré||
Bernadette Sanou Dao||
Norbert Zongo||
Diébédo Francis Kéré||
Antoinette Ouédraogo||
Marie Françoise Ouedraogo||
Jesé Rodríguez Ruiz|Jesé|
Saido Berahino||
Hipólito Rincón|Poli Rincón|
Largie Ramazani||
Mohammed Tchité||
Jeanine Rema|Khadja Nin|
Francine Niyonsaba||
Diane Nukuri||
Arthémon Hatungimana||
Antoine Gakeme||
Esther Kamatari||
Ketty Nivyabandi||
Marguerite Barankitse||
Pierre Claver Mbonimpa||
Jeanne Gapiya-Niyonzima||
Vozinha||
Gelson Martins||
Ryan Mendes da Graça|Ryan Mendes|
Garry Mendes Rodrigues|Garry Rodrigues|
Ró-Ró|Pedro Miguel (football)|
Cesária Évora||
Mayra Andrade||
Tito Paris||
Karin Mensah||
Nancy Vieira||
Walter Tavares||
Nely Carla Alberto||
Ryan Gomes||
Stomy Bugsy||
Germano Almeida||
Arménio Vieira||
Baltasar Lopes da Silva||
Bela Duarte||
Maria Helena Semedo||
Samuel Eto'o||
Samuel Umtiti||
Roger Milla||
Vincent Aboubakar||
Eric-Maxim Choupo-Moting|Eric Maxim Choupo-Moting|
Manu Dibango||
Richard Bona||
Yannick Noah||
Joel Embiid||
Francis Ngannou||
Pascal Siakam||
Andy Allo||
Werewere Liking|Werewere-Liking|
Mason Ewing||
Mongo Beti||
Achille Mbembe||
Djaïli Amadou Amal||
Alice Nkom||
Geoffrey Kondogbia||
Mapou Yanga-Mbiwa||
Oumar Solet||
Foxi Kethevoama|Foxi Kéthévoama|
Habib Habibou||
Romain Sato||
Patrick O'Bryant||
Emmanuel Dongala||
Ézéchiel Ndouassel||
Casimir Ninga||
Marius Mouandilmadji||
Loum Tchaouna||
Leger Djime|Léger Djimrangar|
MC Solaar||
Mounira Mitchala||
Bibiro Ali Taher||
Rosalie Gangué|Rosalie Baguepeng Gangué|
Khalifa Koumadje|Christ Koumadje|
Mahamat Saleh Haroun||
Issa Serge Coelo||
Aché Coelo|Aché Ahmat Moustapha|
Salma Khalil Alio|Salma Khalil|
Koulsy Lamko||
Hindou Oumarou Ibrahim||
Delphine Djiraïbé||
Ali Ahamada||
Kassim Abdallah||
El Fardou Ben Nabouhane||
Rafidine Abdullah||
Chaker Alhadhur||
Nawal||
Feta Ahamada||
Hachim Maaroufou||
Wew|Laetitia Colombani|
Yann M'Vila||
Christopher Samba||
Delvin Ndinga||
Chrislain Matsima||
Prince Oniangué||
Gaitana||
Abd al Malik|Abd al Malik (artiste)|
Kamini||
Jo-Wilfried Tsonga||
Serge Ibaka||
Cyréna Samba-Mayela||
Emmanuel Mudiay||
Alain Mabanckou||
Rhode Bath-Schéba Makoumbou||
Claude Makelélé|Claude Makélélé|
Steve Mandanda||
Gaël Kakuta||
Aaron Wan-Bissaka||
Cédric Bakambu||
Jessy Matador||
Gims||
Papa Wemba||
Mohombi||
Koffi Olomidé||
Franco Luambo||
Dikembe Mutombo||
Bismack Biyombo||
Guerschon Yabusele||
Clint Ndumba-Capela|Clint Capela|
Rachel Mwanza||
Julienne Lusenge||
Kama Sywor Kamanda||
Denis Mukwege||
Caddy Adzuba||
Didier Drogba||
Yaya Touré||
Kolo Touré||
Serge Gnabry||
Désiré Doué||
Alpha Blondy||
Tiken Jah Fakoly||
Marie-Josée Ta Lou-Smith||
Murielle Ahouré|Murielle Ahouré-Demps|
Isaac de Bankolé|Isaach de Bankolé|
Marguerite Abouet||
Claudia Tagbo||
Ahmadou Kourouma||
Véronique Tadjo||
Tanella Boni||
Warsama Hassan||
Ayanleh Souleiman||
Mumin Gala||
Abdi Waiss Mouhyadin||
Abdourahman A. Waberi|Abdourahman Waberi|
Malika Louback||
Mohamed Salah||
Stephan El Shaarawy||
Mohamed El Nenny|Mohamed Elneny|
Omar Marmoush||
Essam el-Hadary|Essam el-Hadari|
Oum Kalthoum||
Dalida||
Amr Diab||
Samira Saïd||
Natacha Atlas||
Sabah|Sabah (chanteuse)|
Ahmed Chafik||
Jaroslav Drobný||
Omar Sharif||
Rami Malek||
Faten Hamama||
Naguib Mahfoud|Naguib Mahfouz|
Constantin Cavafy||
Taha Hussein||
Gohar Gasparyan||
Hassan Fathy||
Inji Aflatoun|Inji Efflatoun|
Maryana Iskander||
Sarah Hegazi||
Ahmed Zewail||
Zahi Hawass||
Samir Amin||
Lauren Étamé Mayer||
Emilio Nsue||
Pedro Obiang||
Omar Mascarell||
Jesús Owono||
Concha Buika||
Salma Paralluelo||
David Davis|David Davis (handball)|
Reïna-Flor Okori||
María Nsué Angüe||
Melibea Obono||
Juan Tomás Ávila Laurel||
Ramón Esono|Ramón Esono Ebalé|
Henok Goitom||
Helen Meles||
Bruno Lauzi||
Lara Saint Paul||
Nura|Nura (rappeuse)|
Zersenay Tadesse||
Daniel Teklehaimanot||
Biniam Girmay||
Ghirmay Ghebreslassie||
Tiffany Haddish||
Zeudi Araya||
Ines Pellegrini||
Dawit Isaak||
Vanessa Tsehaye||
Uncle Waffles||
Sibusiso Matsenjwa||
Richard E. Grant||
Tiffany Simelane||
Patricia McFadden||
Getaneh Kebede||
Abubeker Nassir||
Klawi lhadje el khchine|Bamlak Tessema Weyesa|
Walid Atta||
Yared Bayeh||
Mulatu Astatke||
Saba|Saba (chanteuse danoise)|
Hachalu Hundessa||
Aster Aweke||
Emahoy Tsegué-Maryam Guèbrou||
Mahmoud Ahmed||
Haile Gebrselassie||
Abebe Bikila||
Kenenisa Bekele||
Tirunesh Dibaba||
Ruth Negga||
Hailé Gerima|Haïlé Gerima|
Maaza Mengiste||
Tsegaye Gabre-Medhin||
Liya Kebede||
Yityish Titi Aynaw||
Alexander Boghossian||
Bogaletch Gebre||
Yetnebersh Nigussie||
Meaza Ashenafi||
Segenet Kelemu||
Bethlehem Tilahun Alemu||
Rediet Abebe||
Pierre-Emerick Aubameyang||
Mario Lemina||
Frédéric Bulot||
Bruno Ecuele Manga||
Aaron Boupendza||
Ludacris||
Patience Dabany||
Pierre-Claver Akendengué|Pierre Akendengué|
Stéphane Lasme||
Ruddy Zang-Milama||
Chris Silva||
Géraldine Robert||
Samuel L. Jackson||
Pauline Mvélé|Pauline Mvélé Nambané|
Henri-Joseph Koumba Bididi||
Angèle Rawiri||
Charline Effah||
Owanto||
Marc Ona||
Mathias Jørgensen||
Joshua King|Joshua King (football)|
Musa Barrow||
Yankuba Minteh||
Bakary Gassama||
Sona Jobarteh||
Foday Musa Suso||
Jaysuma Saidy Ndure||
Satou Sabally||
Mouhammadou Jaiteh||
Jaha Dukureh||
Fatima Denton||
Mario Balotelli||
Memphis Depay||
Michael Essien||
Kevin-Prince Boateng||
Marcel Desailly||
Kofi Kingston||
Ignisious Gaisah||
Peter Mensah||
Akosua Busia||
Lydia Forson||
W. E. B. Du Bois||
Yaa Gyasi||
Kwame Anthony Appiah||
Eric Adjetey Anang||
El Anatsui||
David Adjaye||
Naby Keita|Naby Keïta|
Serhou Guirassy||
Bouna Sarr||
Ilaix Moriba||
Ibrahima Traoré||
Mory Kanté||
Black M||
Sekou Doumbouya||
Mamadi Diakité||
Alpha Kaba||
Alpha Diallo|Alpha Diallo (basket-ball)|
Maimouna N'Diaye||
Solomana Kanté||
Tierno Monénembo||
Rainatou Sow||
Hadja Idrissa Bah||
Diaryatou Bah||
Ansu Fati||
Éderzito António Macedo Lopes|Éder (football, 1987)|
Bruma||
Mama Samba Baldé|Mama Baldé|
Toni Silva||
Eneida Marta||
Nathan Jawai||
Mike James|Mike James (basket-ball, 1990)|
K.C. Rivers|K. C. Rivers|
Colton Iverson||
Flora Gomes||
Sana Na N'Hada||
Fátima Djarra Sani||
Victor Wanyama||
McDonald Mariga||
Dennis Oliech||
Stella Mwangi||
Christopher Froome||
Eliud Kipchoge||
Kelvin Kiptum||
David Rudisha||
Lupita Nyong'o||
Edi Gathegi||
Deep Roy||
Ngugi wa Thiong'o||
Binyavanga Wainaina||
Margaret Ogola||
Wanjira Mathai||
Elizabeth Wathuti||
Ory Okolloh||
Louis Leakey||
Barack Obama, Sr.||
Tsepo Mathibelle||
Mamorallo Tjoka||
Thomas Mofolo||
Alphonso Davies||
Sekou Oliseh||
Alex Nimely||
Darlington Nagbe||
Dulee Johnson||
Othello Hunter||
Matee Ajavon||
Joe Ragland||
Joseph Fahnbulleh||
Juliet Ibrahim||
Michael Blackson||
Almoatasembellah Mohamed|Al-Musrati|
Ahmed Saad Osman||
Mohamed El Monir||
Ismael Shradi-Tajouri|Ismael Tajouri-Shradi|
Ihaab Boussefi||
Randy Holcomb||
Ibrahim Al-Koni||
Suleyman Al Baruni||
Hana Elhebshi||
Arwa Abouon||
Salwa Bugaighis||
Jérémy Morel||
Anicet Andrianantenaina|Anicet Abel|
Paulin Voavy||
Faneva Andriatsima||
Romain Métanire||
Eusèbe Jaojoby||
D'Gary||
Poopy||
Anyah||
Éliane Saholinirina||
Sidonie Fiadanantsoa||
Raymond Rajaonarivelo||
Marie-Clémence Paes||
Jean-Luc Raharimanana||
Michèle Rakotoson||
Esther Razanadrasoa||
Marie Christina Kolo||
Tabitha Chawinga||
Temwa Chawinga||
Esau Kanyenda|Essau Kanyenda|
Billie Zangewa||
Gloria Majiga–Kamoto|Gloria Majiga-Kamoto|
Memory Banda||
William Kamkwamba||
Rachel Sibande||
N'Golo Kanté||
Seydou Keita|Seydou Keita (football)|
Mohamed Sissoko||
Frédéric Kanouté||
Mahamadou Diarra||
Salif Keita|Salif Keita (football, 1946)|
Aya Nakamura||
Ali Farka Touré||
Fatoumata Diawara||
Toumani Diabaté||
Rokia Traoré|Rokia Traoré (chanteuse)|
Ladji Doucouré||
Cheick Diallo|Cheick Diallo (basket-ball)|
Abderrahmane Sissako||
Souleymane Cissé||
Fatoumata Coulibaly||
Alex Haley||
Yambo Ouologuem||
Malick Sidibé||
Youma Diakite|Youma Diakité|
Aboubakar Kamara||
El-Hadji Ba|El Hadji Ba|
Beida Dahane|Dahane Beida|
Aboubakary Koita||
Abdoul Ba||
Maalouma Mint Mokhtar Ould Meidah|Malouma|
Noura Mint Seymali||
Med Hondo||
Mohamedou Ould Slahi||
Mohamed El Hassan Ould Dedew||
Mohamed Mahmoud Ould Mohamedou||
Fatimata M'Baye|Fatimata Mbaye|
Aminetou Mint El-Moctar||
Vikash Dhorasoo||
Patrick Kisnorbo||
Lindsay Rose||
Wesley Saïd||
Jonathan Bru||
Chad le Clos||
Kim Le Court|Kim Le Court-Pienaar|
Aurélie Halbwachs||
Stéphane Buckland||
J. M. G. Le Clézio||
Nathacha Appanah||
Ananda Devi||
Pramila Patten||
Achraf Hakimi||
Hakim Ziyech||
Adil Rami||
Yassine Bounou||
Brahim Abdelkader Díaz|Brahim Díaz|
RedOne||
Frida Boccara||
French Montana||
Hindi Zahra||
Faouzia|Faouzia (chanteuse)|
Hicham El Guerrouj||
Nawal El Moutawakel||
Saïd Aouita||
Soufiane el-Bakkali||
Peter Brook||
Nora Fatehi||
Jamel Debbouze||
Fatema Mernissi|Fatima Mernissi|
Tahar Ben Jelloun||
Leïla Slimani||
Amina Bouayach||
Reinildo Mandava||
Simão Mate Junior||
Mexer||
Armando Sá||
Alfons Amade||
Afric Simone||
Gito Baloi||
Maria Mutola||
Leia Dongue||
Edmilsa Governo||
Lucrécia Paco||
Mia Couto||
Paulina Chiziane||
Malangatana Ngwenya||
Bertina Lopes||
Alice Mabota||
Collin Benjamin||
Pyry Soiri||
Oliver Risser||
Frank Fredericks||
Christine Mboma||
Percy Montgomery||
Helalia Johannes||
Behati Prinsloo||
Michelle McLean||
John Muafangejo||
Bience Gawanas||
Moussa Maazou||
Amadou Moutari||
William N'Gounou||
Daouda Kamilou||
Boubacar Talatou||
Mdou Moctar||
Bombino|Bombino (musicien)|
Yacouba Moumouni||
Abdoulrazak Issoufou Alfaga||
Mano Dayak||
Aminatou Seyni||
Ali Badjo Gamatié||
Magaajyia Silberfeld||
Rahmatou Keïta||
Adamou Idé||
Hawad||
Mariam Kamara||
Hadizatou Mani||
Fatou Djibo||
Fadji Maina||
Aïssata Issoufou||
John Obi Mikel||
Victor Osimhen||
Ahmed Musa||
Yakubu Aiyegbeni||
Victor Moses||
Fela Kuti||
Burna Boy||
Dr. Alban||
Wizkid||
Yemi Alade||
Rema|Rema (chanteur)|
Hakeem Olajuwon||
Giánnis Antetokoúnmpo||
Francis Obikwelu||
Oluwatobiloba Amusan|Tobi Amusan|
Chiwetel Ejiofor||
John Boyega||
Adewale Akinnuoye-Agbaje||
Chinua Achebe||
Chimamanda Ngozi Adichie||
Nnamdi Azikiwe||
Agbani Darego||
Hauwa Ibrahim||
Adenike Oladosu||
Aliko Dangote||
Salima Mukansanga||
Olivier Karekezi||
Bi Goua Gohou|Gérard Gohou|
Djihad Bizimana||
Hakim Sahabo||
Dorothée Munyaneza||
Butera Jane Knowless||
Corneille|Corneille (chanteur)|
Frank Ntilikina||
Adrien Niyonshuti||
Claudette Mukasakindi||
Joseph Areruya||
Ncuti Gatwa||
Sonia Rolland||
Carole Karemera||
Scholastique Mukasonga||
Immaculée Ilibagiza||
Yolande Mukagasana||
Paul Rusesabagina||
Godeliève Mukasarasi||
Monique Mujawamariya||
Agnes Kalibata|Agnes Matilda Kalibata|
Monique Nsanzabaganwa||
Naide Gomes||
Agate de Sousa||
Conceição Lima||
Olinda Beja||
Sadio Mané||
Patrice Évra||
Leroy Sané||
Kalidou Koulibaly||
Idrissa Gueye|Idrissa Gueye (football, 1989)|
Akon||
Youssou N'Dour||
Ismaël Lô||
Baaba Maal||
Amy Mbacke Thiam|Amy Mbacké Thiam|
Gorgui Dieng||
Tacko Fall||
Habib Thiam||
Ousmane Sembène||
Khaby Lame||
Richard Bohringer||
Mariama Bâ||
Fatou Diome||
Aminata Sow Fall||
Michael Mancienne||
Kevin Betsy||
Roland Raforme||
Lissa Labiche||
Caroline Abel||
Antonio Rüdiger||
Nathaniel Chalobah||
Kei Kamara||
Umaru Bangura||
Ola Kamara||
Michaela DePrince||
Will Claye||
Eunice Barber||
Solomon Bockarie||
Bunturabie Jalloh||
Idris Elba||
Isaiah Washington||
Adetokumboh M’Cormack|Adetokumboh M'Cormack|
Ishmael Beah||
Asmaa James||
Namina Forna||
Nemata Majeks-Walker||
Kelvin Doe||
Omar Abdulkadir Artan||
Liban Abdi||
K'Naan||
Saado Ali Warsame||
Saba Anglana||
Abdi Bile||
Bashir Abdi||
Ramla Ali||
Mustafa Mohamed||
Iman|Iman (mannequin)|
Barkhad Abdi||
Soraya Miré||
Nuruddin Farah||
Nadifa Mohamed||
Cristina Ali Farah||
Waris Dirie||
Yasmin Warsame||
Hawa Abdi||
Ilwad Elman||
Nimco Ali||
Fartuun Adan||
Jamila Gordon||
Steven Pienaar||
Benedict McCarthy||
Siphiwe Tshabalala||
Aaron Mokoena||
Itumeleng Khune||
Tyla||
Hugh Masekela||
Lucky Dube||
Dave Matthews||
Abdullah Ibrahim||
Trevor Rabin||
Charlene Wittstock||
Steve Nash||
Caster Semenya||
Jody Scheckter||
Charlize Theron||
Troye Sivan||
Arnold Vosloo||
Nadine Gordimer||
J. M. Coetzee||
Wilbur Smith||
Candice Swanepoel||
Kevin Carter||
Zozibini Tunzi||
Steve Biko||
Sydney Brenner||
Mark Shuttleworth||
Christiaan Barnard||
Garang Kuol||
James Joseph|James Joseph Moga|
Machop Chol||
Victor Loturi||
Emmanuel Jal||
Mary Boyoi||
Luol Deng||
Athing Mu||
Grace Bullen||
Guor Marial||
Alek Wek||
Akuol De Mabior||
Anok Yai||
Adut Akech||
Duckie Thot||
Pione Sisto||
Hany Mukhtar||
Taleb Twatiha||
Haitham Mustafa||
Alsarah||
Aïcha Musa Ahmad||
Manute Bol||
Abubaker Kaki||
Bol Bol||
Abdullah the Butcher||
Alexander Siddig||
Amjad Abu Alala|Amjad Abou Alala|
Tayeb Salih||
Leila Aboulela||
Zeinab Badawi||
Rachid Diab|Rashid Diab|
Nisreen Elsaim||
Hawa Abdallah Mohammed Salih||
Awadeya Mahmoud||
Khalida Zahir||
Yussuf Poulsen||
Mbwana Samata|Mbwana Ally Samatta|
Nizar Khalfan||
Amahl Pellegrino||
Novatus Dismas|Novatus Miroshi|
Bi Kidude||
Diamond Platnumz||
Siti binti Saad||
Ali Kiba||
Hasheem Thabeet||
Filbert Bayi||
Alphonce Simbu||
Suleiman Nyambui||
Abdulrazak Gurnah||
Vicky Ntetema||
Elieshi Lema||
Lubaina Himid||
George Lilanga||
Anna Aloys Henga||
Rebeca Gyumi||
Julie Makani||
Irene Tarimo||
Emmanuel Adebayor||
Kossi Agassa||
Moustapha Salifou||
Alaixys Romao||
Mohamed Kader||
Bella Bellow||
Clarisse Agbegnenou||
Kossi Efoui||
Sami Tchak||
Farida Nabourema||
Sami Khedira||
Hatem Ben Arfa||
Lassad Nouioui||
Wahbi Khazri||
Yasin Ayari||
Dhafer Youssef||
Emel Mathlouthi||
Ons Jabeur||
Habiba Ghribi||
Mohammed Gammoudi||
Oussama Mellouli||
Abdellatif Kechiche||
Marwan Kenzari||
Kaouther Ben Hania||
Albert Memmi||
Abou el Kacem Chebbi||
Moungi Bawendi|Moungi G. Bawendi|
Tawhida Ben Cheikh||
Martin Kayongo-Mutumba||
Denis Onyango||
Ibrahim Sekagya||
Michael Azira|Micheal Azira|
Melvyn Lorenzen||
Bobi Wine||
Geoffrey Oryema||
Juliana Kanyomozi||
Joshua Cheptegei||
Stephen Kiprotich||
Peruth Chemutai||
John Akii-Bua||
Nana Kagga Macpherson|Nana Kagga|
Sheila Atim||
Irshad Manji||
Monica Arac de Nyeko||
Doreen Baingana||
Vanessa Nakate||
Kasha Jacqueline Nabagesera||
Gladys Kalema-Zikusoka||
Mahmood Mamdani||
Patson Daka||
Emmanuel Mayuka||
Barbra Banda||
Godfrey Chitalu||
Enock Mwepu||
Muzala Samukonga||
Henry Olonga||
Namwali Serpell||
Mulenga Kapwepwe||
Henry Tayali||
Dambisa Moyo||
Monica Musonda||
Bruce Grobbelaar||
Benjani||
Tino Kadewere||
Marvelous Nakamba||
Brendon Galloway|Brendan Galloway|
Oliver Mtukudzi||
Chiwoniso Maraire||
Stella Chiweshe||
Thomas Mapfumo||
Hope Masike||
Kirsty Coventry||
Cara Black||
Kevin Ullyett||
John Love|John Love (pilote automobile)|
Danai Gurira||
Regé-Jean Page||
Chipo Chung||
Tsitsi Dangarembga||
NoViolet Bulawayo||
Yvonne Vera||
Kudzanai Chiurai||
Colleen Madamombe||
Fanizani Akuda||
Jenni Williams||
Beatrice Mtetwa||
Magodonga Mahlangu||
Linda-Gail Bekker||
"""

# code | nom | recherches sur Wikimedia Commons, séparées par « ; »
PAYS_PHOTOS = """
DZ|Algérie|Ghardaïa M'zab valley;Algiers Algeria;Algeria landscape;Algeria market;Algeria architecture;Algeria museum
AO|Angola|Kalandula Falls;Luanda Angola;Angola landscape;Angola market;Angola architecture;Angola museum
BJ|Bénin|Ganvie stilt village;Porto-Novo Benin;Benin landscape;Benin market;Benin architecture;Benin museum
BW|Botswana|Okavango Delta aerial;Gaborone Botswana;Botswana landscape;Botswana market;Botswana architecture;Botswana museum
BF|Burkina Faso|Tiébélé painted houses;Ouagadougou Burkina Faso;Burkina Faso landscape;Burkina Faso market;Burkina Faso architecture;Burkina Faso museum
BI|Burundi|Lake Tanganyika Burundi Bujumbura;Gitega Burundi;Burundi landscape;Burundi market;Burundi architecture;Burundi museum
CV|Cap-Vert|Mindelo São Vicente;Praia Cape Verde;Cape Verde landscape;Cape Verde market;Cape Verde architecture;Cape Verde museum
CM|Cameroun|Mount Cameroon Buea;Yaoundé Cameroon;Cameroon landscape;Cameroon market;Cameroon architecture;Cameroon museum
CF|Centrafrique|Boali falls;Bangui Central African Republic;Central African Republic landscape;Central African Republic market;Central African Republic architecture;Central African Republic museum
TD|Tchad|Ennedi Aloba Arch;N'Djamena Chad;Chad landscape;Chad market;Chad architecture;Chad museum
KM|Comores|Moroni old mosque;Moroni Comoros;Comoros landscape;Comoros market;Comoros architecture;Comoros museum
CG|Congo|Brazzaville Congo river;Brazzaville Republic of the Congo;Republic of the Congo landscape;Republic of the Congo market;Republic of the Congo architecture;Republic of the Congo museum
CD|RD Congo|Kinshasa Congo River;Kinshasa DR Congo;DR Congo landscape;DR Congo market;DR Congo architecture;DR Congo museum
CI|Côte d'Ivoire|Abidjan Plateau skyline;Yamoussoukro Côte d'Ivoire;Côte d'Ivoire landscape;Côte d'Ivoire market;Côte d'Ivoire architecture;Côte d'Ivoire museum
DJ|Djibouti|Lake Assal Djibouti;Djibouti city;Djibouti landscape;Djibouti market;Djibouti architecture;Djibouti museum
EG|Égypte|Cairo Nile feluccas;Cairo Egypt;Egypt landscape;Egypt market;Egypt architecture;Egypt museum
GQ|Guinée équatoriale|Malabo cathedral;Ciudad de la Paz Equatorial Guinea;Equatorial Guinea landscape;Equatorial Guinea market;Equatorial Guinea architecture;Equatorial Guinea museum
ER|Érythrée|Asmara Fiat Tagliero;Asmara Eritrea;Eritrea landscape;Eritrea market;Eritrea architecture;Eritrea museum
SZ|Eswatini|Eswatini mountains Sibebe;Mbabane Eswatini;Eswatini landscape;Eswatini market;Eswatini architecture;Eswatini museum
ET|Éthiopie|Simien Mountains gelada;Addis Ababa Ethiopia;Ethiopia landscape;Ethiopia market;Ethiopia architecture;Ethiopia museum
GA|Gabon|Loango National Park Gabon;Libreville Gabon;Gabon landscape;Gabon market;Gabon architecture;Gabon museum
GM|Gambie|Gambia River boat;Banjul The Gambia;The Gambia landscape;The Gambia market;The Gambia architecture;The Gambia museum
GH|Ghana|Kumasi Kejetia market;Accra Ghana;Ghana landscape;Ghana market;Ghana architecture;Ghana museum
GN|Guinée|Fouta Djallon waterfall;Conakry Guinea;Guinea landscape;Guinea market;Guinea architecture;Guinea museum
GW|Guinée-Bissau|Bijagós islands;Bissau Guinea-Bissau;Guinea-Bissau landscape;Guinea-Bissau market;Guinea-Bissau architecture;Guinea-Bissau museum
KE|Kenya|Nairobi skyline;Nairobi Kenya;Kenya landscape;Kenya market;Kenya architecture;Kenya museum
LS|Lesotho|Lesotho Maletsunyane Falls;Maseru Lesotho;Lesotho landscape;Lesotho market;Lesotho architecture;Lesotho museum
LR|Liberia|Monrovia aerial Liberia;Monrovia Liberia;Liberia landscape;Liberia market;Liberia architecture;Liberia museum
LY|Libye|Leptis Magna theatre;Tripoli Libya;Libya landscape;Libya market;Libya architecture;Libya museum
MG|Madagascar|Avenue of the Baobabs;Antananarivo Madagascar;Madagascar landscape;Madagascar market;Madagascar architecture;Madagascar museum
MW|Malawi|Lake Malawi Cape Maclear;Lilongwe Malawi;Malawi landscape;Malawi market;Malawi architecture;Malawi museum
ML|Mali|Great Mosque of Djenné;Bamako Mali;Mali landscape;Mali market;Mali architecture;Mali museum
MR|Mauritanie|Chinguetti mosque;Nouakchott Mauritania;Mauritania landscape;Mauritania market;Mauritania architecture;Mauritania museum
MU|Maurice|Le Morne Brabant Mauritius;Port Louis Mauritius;Mauritius landscape;Mauritius market;Mauritius architecture;Mauritius museum
MA|Maroc|Aït Benhaddou;Rabat Morocco;Morocco landscape;Morocco market;Morocco architecture;Morocco museum
MZ|Mozambique|Island of Mozambique;Maputo Mozambique;Mozambique landscape;Mozambique market;Mozambique architecture;Mozambique museum
NA|Namibie|Deadvlei Sossusvlei;Windhoek Namibia;Namibia landscape;Namibia market;Namibia architecture;Namibia museum
NE|Niger|Agadez mosque minaret;Niamey Niger;Niger landscape;Niger market;Niger architecture;Niger museum
NG|Nigeria|Lagos danfo buses;Abuja Nigeria;Nigeria landscape;Nigeria market;Nigeria architecture;Nigeria museum
RW|Rwanda|Kigali convention centre skyline;Kigali Rwanda;Rwanda landscape;Rwanda market;Rwanda architecture;Rwanda museum
ST|São Tomé-et-Príncipe|Pico Cão Grande;São Tomé São Tomé and Príncipe;São Tomé and Príncipe landscape;São Tomé and Príncipe market;São Tomé and Príncipe architecture;São Tomé and Príncipe museum
SN|Sénégal|Saint-Louis Senegal pirogues;Dakar Senegal;Senegal landscape;Senegal market;Senegal architecture;Senegal museum
SC|Seychelles|Anse Source d'Argent;Victoria Seychelles;Seychelles landscape;Seychelles market;Seychelles architecture;Seychelles museum
SL|Sierra Leone|Freetown Sierra Leone hills;Freetown Sierra Leone;Sierra Leone landscape;Sierra Leone market;Sierra Leone architecture;Sierra Leone museum
SO|Somalie|Mogadishu Lido beach;Mogadishu Somalia;Somalia landscape;Somalia market;Somalia architecture;Somalia museum
ZA|Afrique du Sud|Cape Town Table Mountain;Pretoria South Africa;South Africa landscape;South Africa market;South Africa architecture;South Africa museum
SS|Soudan du Sud|Sudd cattle camp Mundari;Juba South Sudan;South Sudan landscape;South Sudan market;South Sudan architecture;South Sudan museum
SD|Soudan|Khartoum Nile confluence Tuti;Khartoum Sudan;Sudan landscape;Sudan market;Sudan architecture;Sudan museum
TZ|Tanzanie|Kilimanjaro Amboseli;Dodoma Tanzania;Tanzania landscape;Tanzania market;Tanzania architecture;Tanzania museum
TG|Togo|Koutammakou takienta;Lomé Togo;Togo landscape;Togo market;Togo architecture;Togo museum
TN|Tunisie|Sidi Bou Said;Tunis Tunisia;Tunisia landscape;Tunisia market;Tunisia architecture;Tunisia museum
UG|Ouganda|Murchison Falls;Kampala Uganda;Uganda landscape;Uganda market;Uganda architecture;Uganda museum
ZM|Zambie|Victoria Falls;Lusaka Zambia;Zambia landscape;Zambia market;Zambia architecture;Zambia museum
ZW|Zimbabwe|Harare skyline jacaranda;Harare Zimbabwe;Zimbabwe landscape;Zimbabwe market;Zimbabwe architecture;Zimbabwe museum
"""

# pays, date, titre | recherches, de la plus précise à la plus large
ETAPES = """
Algérie, 202 av JC, La Numidie de Massinissa|Massinissa Numidia Algeria;Massinissa Algeria;Numidia Algeria;Berber Algeria;Algeria history
Algérie, 1516, La régence d'Alger|Regency Algiers Algeria;Regency Algeria;Algiers Algeria;Ottoman Algeria;Algeria history
Algérie, 1830, La France prend Alger|France Algiers Algeria;Algiers Algeria;Emir Algeria;Abdelkader Algeria;Algeria history
Algérie, 1945, Sétif et Guelma|Sétif Guelma Algeria;Sétif Algeria;Guelma Algeria;Protests Algeria;Algeria history
Algérie, 1954, La guerre commence|war begins Algeria;Algeria history
Algérie, 1962, Indépendante|Algeria independence monument;Algeria independence 1962;Algiers monument
Algérie, 1992, La décennie noire|black decade Algeria;Elections Algeria;Algeria history
Algérie, 2019, Le Hirak|Hirak Algeria;Friday Algeria;Bouteflika Algeria;Algeria history
Angola, 1390, Le royaume du Kongo|Kingdom Kongo Angola;Kingdom Angola;Kongo Angola;Mbanza Angola;Angola history
Angola, 1575, Luanda|Luanda Angola;Angola history
Angola, 1961, La lutte armée|armed struggle Angola;Portugal Angola;Angola history
Angola, 1975, Indépendant|Angola independence monument;Angola independence 1975;Luanda monument
Angola, 1975, Une guerre de 27 ans|27-year war Angola;Cold Angola;Angola history
Angola, 2002, La paix|Peace Angola;Jonas Angola;Savimbi Angola;Angola history
Bénin, 1625, Le royaume du Dahomey|Kingdom Dahomey Benin;Kingdom Benin;Dahomey Benin;Abomey Benin;Benin history
Bénin, 1727, Ouidah et la traite|Ouidah slave trade Benin;Ouidah Benin;Dahomey Benin;Benin history
Bénin, 1894, Béhanzin exilé|Béhanzin exiled Benin;Béhanzin Benin;King Benin;Benin history
Bénin, 1960, Indépendant|Benin independence monument;Benin independence 1960;Porto-Novo monument
Bénin, 1975, Le Dahomey devient le Bénin|Dahomey Benin;Mathieu Benin;Kérékou Benin;Benin history
Bénin, 1990, La conférence nationale|national conference Benin;Other Benin;Benin history
Bénin, 2021, Le retour des trésors|treasures return Benin;Abomey Benin;Benin history
Botswana, 1300, Les Tswana|Tswana Botswana;Herding Botswana;Kalahari Botswana;Botswana history
Botswana, 1885, Un protectorat britannique|British protectorate Botswana;Bechuanaland Botswana;Botswana history
Botswana, 1966, Indépendant|Botswana independence monument;Botswana independence 1966;Gaborone monument
Botswana, 1967, Des diamants|Diamonds Botswana;Botswana history
Botswana, 2024, Première alternance|change party Botswana;Duma Botswana;Boko Botswana;Botswana history
Burkina Faso, 1450, Les royaumes mossi|Mossi kingdoms Burkina Faso;Mossi Burkina Faso;Kingdoms Burkina Faso;Ouagadougou Burkina Faso;Burkina Faso history
Burkina Faso, 1896, La France prend Ouagadougou|France Ouagadougou Burkina Faso;Ouagadougou Burkina Faso;Upper Burkina Faso;Volta Burkina Faso;Burkina Faso history
Burkina Faso, 1960, Indépendant|Burkina Faso independence monument;Burkina Faso independence 1960;Ouagadougou monument
Burkina Faso, 1983, Thomas Sankara|Thomas Sankara Burkina Faso;Thomas Burkina Faso;Sankara Burkina Faso;Burkina Faso history
Burkina Faso, 2014, La rue chasse Compaoré|street drives Compaoré Burkina Faso;Compaoré Burkina Faso;Burkina Faso history
Burkina Faso, 2015, La guerre au Sahel|War Sahel Burkina Faso;Sahel Burkina Faso;Jihadist Burkina Faso;Burkina Faso history
Burundi, 1680, Le royaume du Burundi|Kingdom Burundi;Burundi history
Burundi, 1890, Allemagne, puis Belgique|Germany Belgium Burundi;Germany Burundi;Belgium Burundi;Burundi history
Burundi, 1961, Rwagasore assassiné|Rwagasore murdered Burundi;Rwagasore Burundi;Burundi history
Burundi, 1962, Indépendant|Burundi independence monument;Burundi independence 1962;Gitega monument
Burundi, 1993, Le président tué|killed Burundi;Melchior Burundi;Ndadaye Burundi;Burundi history
Burundi, 2000, Les accords d'Arusha|Arusha accords Burundi;Arusha Burundi;Nelson Burundi;Mandela Burundi;Burundi history
Cap-Vert, 1462, Des îles sans habitants|Islands people Cape Verde;Islands Cape Verde;Santiago Cape Verde;Cape Verde history
Cap-Vert, 1956, Amílcar Cabral|Amílcar Cabral Cape Verde;Amílcar Cape Verde;Cabral Cape Verde;Guinea-Bissau Cape Verde;Cape Verde history
Cap-Vert, 1975, Indépendant|Cape Verde independence monument;Cape Verde independence 1975;Praia monument
Cap-Vert, 1991, Plusieurs partis|Several parties Cape Verde;Several Cape Verde;Cape Verde history
Cap-Vert, 2024, Sans paludisme|Malaria-free Cape Verde;Cape Verde history
Cameroun, 1394, Le royaume bamoun|Bamum Kingdom Cameroon;Bamum Cameroon;Kingdom Cameroon;Foumban Cameroon;Cameroon history
Cameroun, 1884, Colonie allemande|German colony Cameroon;Duala Cameroon;Germany Cameroon;Cameroon history
Cameroun, 1916, Coupé en deux|Cut Cameroon;United Cameroon;Kingdom Cameroon;Cameroon history
Cameroun, 1958, Um Nyobè tué|Nyobè killed Cameroon;Nyobè Cameroon;Cameroon history
Cameroun, 1960, Indépendant|Cameroon independence monument;Cameroon independence 1960;Yaoundé monument
Cameroun, 1982, Paul Biya|Paul Biya Cameroon;Paul Cameroon;Biya Cameroon;Ahmadou Cameroon;Cameroon history
Cameroun, 2016, La crise anglophone|Anglophone crisis Cameroon;Anglophone Cameroon;English-speaking Cameroon;Cameroon history
Centrafrique, 1890, Rabah|Rabih Central African Republic;Sudan Central African Republic;Central African Republic history
Centrafrique, 1903, L'Oubangui-Chari|Ubangi-Shari Central African Republic;Forced Central African Republic;Central African Republic history
Centrafrique, 1959, Boganda meurt|Boganda dies Central African Republic;Boganda Central African Republic;Barthélemy Central African Republic;Central African Republic history
Centrafrique, 1960, Indépendante|Central African Republic independence monument;Central African Republic independence 1960;Bangui monument
Centrafrique, 1977, Bokassa empereur|Bokassa emperor Central African Republic;Bokassa Central African Republic;Central African Republic history
Centrafrique, 2013, La guerre civile|Civil war Central African Republic;Civil Central African Republic;Séléka Central African Republic;Bangui Central African Republic;Central African Republic history
Tchad, 700, Le Kanem|Kanem Chad;Lake Chad;Africa Chad;Chad history
Tchad, 1900, La bataille de Kousséri|Battle Kousséri Chad;Battle Chad;Kousséri Chad;Rabih Chad;Chad history
Tchad, 1940, Le Tchad rejoint de Gaulle|Chad joins Gaulle;Gaulle Chad;Governor Chad;Félix Chad;Chad history
Tchad, 1960, Indépendant|Chad independence monument;Chad independence 1960;N'Djamena monument
Tchad, 1987, La guerre des Toyota|Toyota War Chad;Toyota Chad;Chad Chad;Libya Chad;Chad history
Tchad, 2021, Déby meurt au front|Déby dies front Chad;Déby Chad;Idriss Chad;Mahamat Chad;Chad history
Comores, 1000, Des îles de marins|Islands sailors Comoros;Islands Comoros;Swahili Comoros;Arabs Comoros;Comoros history
Comores, 1841, La France achète Mayotte|France buys Mayotte Comoros;Mayotte Comoros;Comoros history
Comores, 1975, Indépendantes|Comoros independence monument;Comoros independence 1975;Moroni monument
Comores, 1978, Bob Denard|Bob Denard Comoros;Denard Comoros;Comoros history
Comores, 2001, Une présidence tournante|rotating presidency Comoros;Each Comoros;Comoros history
Congo, 1550, Le royaume de Loango|Kingdom Loango Republic of the Congo;Kingdom Republic of the Congo;Loango Republic of the Congo;Republic of the Congo history
Congo, 1880, Le traité Makoko|Makoko treaty Republic of the Congo;Makoko Republic of the Congo;Teke Republic of the Congo;Brazza Republic of the Congo;Republic of the Congo history
Congo, 1921, Le chemin de fer Congo-Océan|Congo-Ocean railway Republic of the Congo;Congo-Ocean Republic of the Congo;Republic of the Congo history
Congo, 1940, Capitale de la France libre|Capital Free France Republic of the Congo;Capital Republic of the Congo;Free Republic of the Congo;Brazzaville Republic of the Congo;Republic of the Congo history
Congo, 1960, Indépendant|Republic of the Congo independence monument;Republic of the Congo independence 1960;Brazzaville monument
Congo, 1997, Sassou-Nguesso revient|Sassou-Nguesso returns Republic of the Congo;Sassou-Nguesso Republic of the Congo;Republic of the Congo history
RD Congo, 1390, Kongo, Luba, Lunda, Kuba|Kongo Luba Lunda Kuba DR Congo;Kongo DR Congo;Luba DR Congo;Lunda DR Congo;DR Congo history
RD Congo, 1885, Le Congo de Léopold II|Leopold II Congo;Leopold DR Congo;II DR Congo;King DR Congo;DR Congo history
RD Congo, 1908, Le Congo belge|Belgian Congo;Belgium DR Congo;DR Congo history
RD Congo, 1960, Indépendant|DR Congo independence monument;DR Congo independence 1960;Kinshasa monument
RD Congo, 1961, Lumumba assassiné|Lumumba murdered DR Congo;Lumumba DR Congo;Katanga DR Congo;Belgium DR Congo;DR Congo history
RD Congo, 1971, Le Zaïre de Mobutu|Mobutu Zaire DR Congo;Mobutu DR Congo;Zaire DR Congo;DR Congo history
RD Congo, 1998, La grande guerre d'Afrique|Africa great war DR Congo;Africa DR Congo;Nine DR Congo;DR Congo history
RD Congo, 2025, Goma prise par le M23|Goma M23 DR Congo;Goma DR Congo;Rwanda DR Congo;DR Congo history
Côte d'Ivoire, 1710, Kong et les Akan|Kong Akan Côte d'Ivoire;Kong Côte d'Ivoire;Akan Côte d'Ivoire;Traders Côte d'Ivoire;Côte d'Ivoire history
Côte d'Ivoire, 1893, Colonie française|French colony Côte d'Ivoire;Samori Côte d'Ivoire;Côte d'Ivoire history
Côte d'Ivoire, 1960, Indépendante|Côte d'Ivoire independence monument;Côte d'Ivoire independence 1960;Yamoussoukro monument
Côte d'Ivoire, 1978, Premier producteur de cacao|World top cocoa grower Côte d'Ivoire;World Côte d'Ivoire;Côte d'Ivoire history
Côte d'Ivoire, 2002, Le pays coupé en deux|split Côte d'Ivoire;Côte d'Ivoire history
Côte d'Ivoire, 2010, La crise électorale|election crisis Côte d'Ivoire;Alassane Côte d'Ivoire;Ouattara Côte d'Ivoire;Côte d'Ivoire history
Djibouti, 1400, Afars et Issas|Afar Issa Djibouti;Afar Djibouti;Issa Djibouti;Sultanates Djibouti;Djibouti history
Djibouti, 1884, La Côte française des Somalis|French Somaliland Djibouti;Somaliland Djibouti;Addis Djibouti;Ababa Djibouti;Djibouti history
Djibouti, 1977, Indépendant|Djibouti independence monument;Djibouti independence 1977;Djibouti monument
Djibouti, 2002, Un pays de bases|bases Djibouti;United Djibouti;States Djibouti;Japan Djibouti;Djibouti history
Égypte, 3100 av JC, Trois mille ans de pharaons|thousand pharaohs Egypt;Nile Egypt;Egypt history
Égypte, 969, Le Caire|Cairo Egypt;Fatimids Egypt;Al-Azhar Egypt;Egypt history
Égypte, 1882, Occupation britannique|British occupation Egypt;United Egypt;Kingdom Egypt;Suez Egypt;Egypt history
Égypte, 1922, Indépendante|Egypt independence monument;Egypt independence 1922;Cairo monument
Égypte, 1956, Nasser nationalise Suez|Nasser nationalises Suez Egypt;Nasser Egypt;Suez Egypt;United Egypt;Egypt history
Égypte, 1979, La paix avec Israël|Peace Israel Egypt;Peace Egypt;Israel Egypt;Anwar Egypt;Egypt history
Égypte, 2011, La place Tahrir|Tahrir Square Egypt;Tahrir Egypt;Square Egypt;Hosni Egypt;Egypt history
Guinée équatoriale, 1500, Les Bubi|Bubi Equatorial Guinea;Bioko Equatorial Guinea;Equatorial Guinea history
Guinée équatoriale, 1778, L'Espagne arrive|Spain arrives Equatorial Guinea;Spain Equatorial Guinea;Portugal Equatorial Guinea;Equatorial Guinea history
Guinée équatoriale, 1968, Indépendante|Equatorial Guinea independence monument;Equatorial Guinea independence 1968;Ciudad de la Paz monument
Guinée équatoriale, 1979, Obiang|Obiang Equatorial Guinea;Equatorial Guinea history
Guinée équatoriale, 1996, Le pétrole|Oil Equatorial Guinea;Equatorial Guinea history
Érythrée, 100, Adoulis, port d'Aksoum|Adulis port Aksum Eritrea;Adulis Eritrea;Aksum Eritrea;Ships Eritrea;Eritrea history
Érythrée, 1890, Première colonie italienne|Italy colony Eritrea;Italy Eritrea;Asmara Eritrea;Eritrea history
Érythrée, 1962, Annexée par l'Éthiopie|Annexed Ethiopia Eritrea;Annexed Eritrea;Ethiopia Eritrea;Eritrea history
Érythrée, 1993, Indépendante|Eritrea independence monument;Eritrea independence 1993;Asmara monument
Érythrée, 1998, La guerre contre l'Éthiopie|War Ethiopia Eritrea;Ethiopia Eritrea;Peace Eritrea;Eritrea history
Érythrée, 2001, Plus de presse libre|free press Eritrea;Newspapers Eritrea;Eritrea history
Eswatini, 1745, Le royaume swazi|Swazi Kingdom Eswatini;Swazi Eswatini;Kingdom Eswatini;Dlamini Eswatini;Eswatini history
Eswatini, 1903, Protectorat britannique|British protectorate Eswatini;Boer Eswatini;Eswatini history
Eswatini, 1968, Indépendant|Eswatini independence monument;Eswatini independence 1968;Mbabane monument
Eswatini, 1973, Le roi seul|king alone Eswatini;Political Eswatini;Eswatini history
Eswatini, 2018, Le Swaziland devient l'Eswatini|Swaziland Eswatini;King Eswatini;Mswati Eswatini;Swazi Eswatini;Eswatini history
Éthiopie, 100, Aksoum|Aksum Ethiopia;Gold Ethiopia;Christian Ethiopia;Ethiopia history
Éthiopie, 1896, Adoua|Adwa Ethiopia;Italy Ethiopia;Ethiopia history
Éthiopie, 1936, L'Italie de Mussolini occupe le pays|Mussolini Italy occupies Ethiopia;Mussolini Ethiopia;Italy Ethiopia;Ethiopians Ethiopia;Ethiopia history
Éthiopie, 1941, L'empereur revient|Ethiopia independence monument;Ethiopia independence 1941;Addis Ababa monument
Éthiopie, 1984, La grande famine|great famine Ethiopia;Derg Ethiopia;Ethiopia history
Éthiopie, 1991, La fin du Derg|end Derg Ethiopia;Derg Ethiopia;Addis Ethiopia;Ababa Ethiopia;Ethiopia history
Éthiopie, 2020, La guerre du Tigré|Tigray war Ethiopia;Tigray Ethiopia;Ethiopia history
Éthiopie, 2025, Le grand barrage du Nil|great Nile dam Ethiopia;Nile Ethiopia;Africa Ethiopia;Ethiopia history
Gabon, 1300, Les peuples de la forêt|Peoples forest Gabon;Peoples Gabon;Myene Gabon;Fang Gabon;Gabon history
Gabon, 1839, Le traité du roi Denis|King Denis treaty Gabon;King Gabon;Denis Gabon;Libreville Gabon;Gabon history
Gabon, 1960, Indépendant|Gabon independence monument;Gabon independence 1960;Libreville monument
Gabon, 1967, Les Bongo|Bongos Gabon;Omar Gabon;Bongo Gabon;Gabon history
Gabon, 2002, Treize parcs nationaux|Thirteen national parks Gabon;Thirteen Gabon;Gabon history
Gambie, 1300, Dans l'empire du Mali|Within Mali Empire Gambia;Within Gambia;Mali Gambia;Empire Gambia;Gambia history
Gambie, 1816, Bathurst|Bathurst Gambia;Banjul Gambia;Gambia history
Gambie, 1965, Indépendante|Gambia independence monument;Gambia independence 1965;Banjul monument
Gambie, 1982, La Sénégambie|Senegambia Gambia;Senegal Gambia;Gambia history
Gambie, 2017, Jammeh s'en va|Jammeh leaves Gambia;Jammeh Gambia;Beaten Gambia;Neighbouring Gambia;Gambia history
Ghana, 1701, L'Empire ashanti|Asante Empire Ghana;Asante Ghana;Empire Ghana;Around Ghana;Ghana history
Ghana, 1482, Elmina|Elmina Ghana;European Ghana;Sahara Ghana;Ghana history
Ghana, 1900, Yaa Asantewaa|Yaa Asantewaa Ghana;Asantewaa Ghana;Golden Ghana;Stool Ghana;Ghana history
Ghana, 1957, Indépendant|Ghana independence monument;Ghana independence 1957;Accra monument
Ghana, 1981, Rawlings|Rawlings Ghana;Jerry Ghana;Ghana history
Ghana, 2000, Le pouvoir change par les urnes|Power changes hands ballot box Ghana;Power Ghana;John Ghana;Kufuor Ghana;Ghana history
Guinée, 1725, Le Fouta-Djalon|Futa Jallon Guinea;Futa Guinea;Jallon Guinea;Muslim Guinea;Guinea history
Guinée, 1898, Samori capturé|Samori captured Guinea;Samori Guinea;Ture Guinea;Guinea history
Guinée, 1958, La Guinée dit non|Guinea independence monument;Guinea independence 1958;Conakry monument
Guinée, 1984, La mort de Sékou Touré|death Sékou Touré Guinea;Sékou Guinea;Touré Guinea;Guinea history
Guinée, 2009, Le massacre du stade|stadium massacre Guinea;Conakry Guinea;Guinea history
Guinée, 2013, Ebola|Ebola Guinea;Guinea history
Guinée-Bissau, 1537, Le royaume de Gabou|Kingdom Kaabu Guinea-Bissau;Kingdom Guinea-Bissau;Kaabu Guinea-Bissau;Born Guinea-Bissau;Guinea-Bissau history
Guinée-Bissau, 1588, Cacheu|Cacheu Guinea-Bissau;Portugal Guinea-Bissau;Guinea-Bissau history
Guinée-Bissau, 1963, La guerre de libération|war liberation Guinea-Bissau;Amílcar Guinea-Bissau;Cabral Guinea-Bissau;Guinea-Bissau history
Guinée-Bissau, 1973, Indépendante|Guinea-Bissau independence monument;Guinea-Bissau independence 1973;Bissau monument
Guinée-Bissau, 1998, La guerre civile|Civil war Guinea-Bissau;Civil Guinea-Bissau;Guinea-Bissau history
Guinée-Bissau, 2009, Le président Vieira tué|Vieira killed Guinea-Bissau;Vieira Guinea-Bissau;Guinea-Bissau history
Kenya, 1000, Les ports swahilis|Swahili ports Kenya;Swahili Kenya;Mombasa Kenya;Malindi Kenya;Kenya history
Kenya, 1895, Protectorat britannique|British protectorate Kenya;Mombasa Kenya;Lake Kenya;Victoria Kenya;Kenya history
Kenya, 1952, La révolte des Mau Mau|Mau uprising Kenya;Kikuyu Kenya;Kenya history
Kenya, 1963, Indépendant|Kenya independence monument;Kenya independence 1963;Nairobi monument
Kenya, 2004, Wangari Maathai|Wangari Maathai Kenya;Wangari Kenya;Maathai Kenya;Nobel Kenya;Kenya history
Kenya, 2007, Les violences après le vote|Violence vote Kenya;Violence Kenya;Kenya history
Kenya, 2024, La jeunesse dans la rue|Young people streets Kenya;Young Kenya;Kenya history
Lesotho, 1822, Moshoeshoe Ier|Moshoeshoe Lesotho;Thaba Lesotho;Bosiu Lesotho;Lesotho history
Lesotho, 1868, Protégé par Londres|Protected London Lesotho;Protected Lesotho;Moshoeshoe Lesotho;Boers Lesotho;Lesotho history
Lesotho, 1966, Indépendant|Lesotho independence monument;Lesotho independence 1966;Maseru monument
Lesotho, 1998, L'Afrique du Sud intervient|South Africa steps Lesotho;Maseru Lesotho;Lesotho history
Lesotho, 2004, L'eau des montagnes|Mountain water Lesotho;Mountain Lesotho;Mohale Lesotho;Lesotho history
Liberia, 1500, La côte du poivre|Pepper Coast Liberia;Pepper Liberia;Coast Liberia;Bassa Liberia;Liberia history
Liberia, 1822, Des Noirs américains arrivent|Black Americans arrive Liberia;Black Liberia;Americans Liberia;American Liberia;Liberia history
Liberia, 1847, Première république d'Afrique|Liberia independence monument;Liberia independence 1847;Monrovia monument
Liberia, 1989, Quatorze ans de guerre|Fourteen war Liberia;Fourteen Liberia;Liberia history
Liberia, 2006, Ellen Johnson Sirleaf|Ellen Johnson Sirleaf Liberia;Ellen Liberia;Johnson Liberia;Sirleaf Liberia;Liberia history
Liberia, 2018, George Weah|George Weah Liberia;George Liberia;Weah Liberia;Ballon Liberia;Liberia history
Libye, 631 av JC, Cyrène et Tripoli|Cyrene Tripoli Libya;Cyrene Libya;Tripoli Libya;Greek Libya;Libya history
Libye, 1551, Province ottomane|Ottoman province Libya;Ottoman Libya;Tripoli Libya;Istanbul Libya;Libya history
Libye, 1911, L'Italie attaque|Italy attacks Libya;Italy Libya;Omar Libya;Libya history
Libye, 1951, Indépendante|Libya independence monument;Libya independence 1951;Tripoli monument
Libye, 1959, Le pétrole|Oil Libya;Libya history
Libye, 1969, Kadhafi|Gaddafi Libya;Libya history
Libye, 2011, La chute|fall Libya;NATO Libya;Libya history
Madagascar, 700, Venus de Bornéo et d'Afrique|Borneo Africa Madagascar;Borneo Madagascar;Madagascar history
Madagascar, 1787, Andrianampoinimerina|Andrianampoinimerina Madagascar;Madagascar history
Madagascar, 1896, Colonie française|French colony Madagascar;Queen Madagascar;Ranavalona Madagascar;Madagascar history
Madagascar, 1947, L'insurrection|uprising Madagascar;Madagascar history
Madagascar, 1960, Indépendante|Madagascar independence monument;Madagascar independence 1960;Antananarivo monument
Madagascar, 2002, Deux présidents|presidents Madagascar;Marc Madagascar;Ravalomanana Madagascar;Madagascar history
Malawi, 1480, Les Maravi|Maravi Malawi;Malawi history
Malawi, 1891, Protectorat britannique|British protectorate Malawi;Nyasaland Malawi;Malawi history
Malawi, 1915, John Chilembwe|John Chilembwe Malawi;John Malawi;Chilembwe Malawi;Malawi history
Malawi, 1964, Indépendant|Malawi independence monument;Malawi independence 1964;Lilongwe monument
Malawi, 1994, Des élections libres|Free elections Malawi;Free Malawi;Bakili Malawi;Muluzi Malawi;Malawi history
Malawi, 2020, Les juges annulent le vote|Judges cancel vote Malawi;Judges Malawi;Malawi history
Mali, 1235, L'empire de Soundiata|Sundiata empire Mali;Sundiata Mali;Mali history
Mali, 1464, L'Empire songhaï|Songhai Empire Mali;Songhai Mali;Empire Mali;Timbuktu Mali;Mali history
Mali, 1892, Le Soudan français|French Sudan Mali;Sudan Mali;Hadj Mali;Umar Mali;Mali history
Mali, 1960, Indépendant|Mali independence monument;Mali independence 1960;Bamako monument
Mali, 1991, La démocratie|Democracy Mali;Moussa Mali;Traoré Mali;Mali history
Mali, 2012, Le nord occupé|north occupied Mali;Jihadists Mali;Timbuktu Mali;Families Mali;Mali history
Mali, 2025, Adieu à la CEDEAO|Leaving ECOWAS Mali;Leaving Mali;ECOWAS Mali;Burkina Mali;Mali history
Mauritanie, 1050, Les Almoravides|Almoravids Mauritania;Setting Mauritania;Spain Mauritania;Mauritania history
Mauritanie, 1903, La France s'installe|France moves Mauritania;Mauritania history
Mauritanie, 1960, Indépendante|Mauritania independence monument;Mauritania independence 1960;Nouakchott monument
Mauritanie, 1981, L'esclavage aboli|Slavery abolished Mauritania;Slavery Mauritania;Mauritania history
Mauritanie, 1989, La crise avec le Sénégal|crisis Senegal Mauritania;Senegal Mauritania;Tens Mauritania;Black Mauritania;Mauritania history
Mauritanie, 2019, Un président passe la main|hands Mauritania;Mauritania history
Maurice, 1638, Une île sans habitants|island people Mauritius;Mauritius history
Maurice, 1715, L'île de France|Isle France Mauritius;Isle Mauritius;United Mauritius;Kingdom Mauritius;Mauritius history
Maurice, 1834, Les engagés indiens|Indian indentured workers Mauritius;Indian Mauritius;India Mauritius;Mauritius history
Maurice, 1968, Indépendante|Mauritius independence monument;Mauritius independence 1968;Port Louis monument
Maurice, 1992, Une république|republic Mauritius;Queen Mauritius;United Mauritius;Kingdom Mauritius;Mauritius history
Maurice, 2025, Les Chagos|Chagos Mauritius;United Mauritius;Kingdom Mauritius;Mauritius history
Maroc, 789, Idris Ier|Idris Morocco;Morocco Morocco;Muslim Morocco;Morocco history
Maroc, 1070, Marrakech|Marrakesh Morocco;Almoravids Morocco;Almohads Morocco;Spain Morocco;Morocco history
Maroc, 1912, Le protectorat|protectorate Morocco;Spain Morocco;Morocco history
Maroc, 1921, Abdelkrim|Abd el-Krim Morocco;Spanish Morocco;Morocco history
Maroc, 1956, Indépendant|Morocco independence monument;Morocco independence 1956;Rabat monument
Maroc, 1975, La Marche verte|Green March Morocco;Green Morocco;March Morocco;Moroccans Morocco;Morocco history
Maroc, 2011, Une nouvelle constitution|constitution Morocco;Morocco history
Mozambique, 1100, Sofala, le port de l'or|Sofala port gold Mozambique;Sofala Mozambique;Zimbabwe Mozambique;India Mozambique;Mozambique history
Mozambique, 1505, Les Portugais|Portuguese Mozambique;Sofala Mozambique;Island Mozambique;Mozambique history
Mozambique, 1964, La guerre d'indépendance|war independence Mozambique;Frelimo Mozambique;Mozambique history
Mozambique, 1975, Indépendant|Mozambique independence monument;Mozambique independence 1975;Maputo monument
Mozambique, 1992, La fin de la guerre civile|civil war ends Mozambique;Fifteen Mozambique;Mozambique history
Mozambique, 2017, Le Cabo Delgado|Cabo Delgado Mozambique;Cabo Mozambique;Delgado Mozambique;Jihadist Mozambique;Mozambique history
Namibie, 25500 av JC, Des peintures très anciennes|Very old paintings Namibia;Very Namibia;Apollo Namibia;Cave Namibia;Namibia history
Namibie, 1884, Colonie allemande|German colony Namibia;Herero Namibia;Nama Namibia;Namibia history
Namibie, 1915, L'Afrique du Sud prend le pays|South Africa Namibia;Namibia history
Namibie, 1966, La lutte de la SWAPO|SWAPO struggle Namibia;SWAPO Namibia;Namibia history
Namibie, 1990, Indépendante|Namibia independence monument;Namibia independence 1990;Windhoek monument
Namibie, 2025, Netumbo Nandi-Ndaitwah|Netumbo Nandi-Ndaitwah Namibia;Netumbo Namibia;Nandi-Ndaitwah Namibia;Namibia history
Niger, 1449, Agadez|Agadez Niger;Tuareg Niger;Niger history
Niger, 1899, La colonne Voulet-Chanoine|Voulet-Chanoine column Niger;Voulet-Chanoine Niger;Niger history
Niger, 1960, Indépendant|Niger independence monument;Niger independence 1960;Niamey monument
Niger, 1971, L'uranium d'Arlit|uranium Arlit Niger;Arlit Niger;Niger history
Niger, 1995, La paix avec les Touaregs|Peace Tuareg Niger;Peace Niger;Tuareg Niger;Niger history
Niger, 2021, Un passage de pouvoir|handover power Niger;Niger history
Nigeria, 500 av JC, Nok, Ifé, Bénin|Nok Ife Benin Nigeria;Benin Nigeria;Twenty-five Nigeria;Nigeria history
Nigeria, 1804, Le califat de Sokoto|Sokoto Caliphate Nigeria;Sokoto Nigeria;Caliphate Nigeria;Africa Nigeria;Nigeria history
Nigeria, 1897, Benin City pillée|Benin City looted Nigeria;Benin Nigeria;City Nigeria;Nigeria history
Nigeria, 1914, Le Nigeria|Nigeria;United Nigeria;Kingdom Nigeria;Nigeria history
Nigeria, 1960, Indépendant|Nigeria independence monument;Nigeria independence 1960;Abuja monument
Nigeria, 1967, La guerre du Biafra|Biafran war Nigeria;Biafran Nigeria;Nigeria history
Nigeria, 1986, Wole Soyinka|Wole Soyinka Nigeria;Wole Nigeria;Soyinka Nigeria;Nobel Nigeria;Nigeria history
Nigeria, 2014, Les filles de Chibok|Chibok girls Nigeria;Chibok Nigeria;Boko Nigeria;Haram Nigeria;Nigeria history
Rwanda, 1450, Le royaume du Rwanda|Kingdom Rwanda;Rwanda history
Rwanda, 1899, Allemagne, puis Belgique|Germany Belgium Rwanda;Germany Rwanda;Belgium Rwanda;Hutu Rwanda;Rwanda history
Rwanda, 1959, Premiers massacres|massacres Rwanda;Tutsi Rwanda;Rwanda history
Rwanda, 1962, Indépendant|Rwanda independence monument;Rwanda independence 1962;Kigali monument
Rwanda, 1994, Le génocide des Tutsi|genocide Tutsi Rwanda;Tutsi Rwanda;Rwanda history
Rwanda, 2001, Les gacaca|gacaca courts Rwanda;Village Rwanda;Rwanda history
Rwanda, 2008, Plus de femmes que d'hommes|women men Rwanda;Rwanda history
São Tomé-et-Príncipe, 1470, Des îles sans habitants|Islands people São Tomé and Príncipe;Islands São Tomé and Príncipe;São Tomé and Príncipe history
São Tomé-et-Príncipe, 1908, Le cacao de la honte|Cocoa shame São Tomé and Príncipe;Cocoa São Tomé and Príncipe;São Tomé and Príncipe history
São Tomé-et-Príncipe, 1953, Le massacre de Batepá|Batepá massacre São Tomé and Príncipe;Batepá São Tomé and Príncipe;São Tomé and Príncipe history
São Tomé-et-Príncipe, 1975, Indépendantes|São Tomé and Príncipe independence monument;São Tomé and Príncipe independence 1975;São Tomé monument
São Tomé-et-Príncipe, 1991, Des élections libres|Free elections São Tomé and Príncipe;Free São Tomé and Príncipe;Miguel São Tomé and Príncipe;Trovoada São Tomé and Príncipe;São Tomé and Príncipe history
Sénégal, 1350, L'empire du Djolof|Jolof Empire Senegal;Jolof Senegal;Empire Senegal;Wolof Senegal;Senegal history
Sénégal, 1659, Saint-Louis|Saint-Louis Senegal;France Senegal;Gorée Senegal;Senegal history
Sénégal, 1886, Lat Dior meurt au combat|Lat Dior dies battle Senegal;Dior Senegal;Senegal history
Sénégal, 1944, Thiaroye|Thiaroye Senegal;Senegal history
Sénégal, 1960, Indépendant|Senegal independence monument;Senegal independence 1960;Dakar monument
Sénégal, 2000, L'alternance|change party Senegal;Abdoulaye Senegal;Wade Senegal;Abdou Senegal;Senegal history
Sénégal, 2002, Le Joola|Joola Senegal;Senegal history
Sénégal, 2024, Bassirou Diomaye Faye|Bassirou Diomaye Faye Senegal;Bassirou Senegal;Diomaye Senegal;Faye Senegal;Senegal history
Seychelles, 1756, Des îles sans habitants|Islands people Seychelles;Islands Seychelles;United Seychelles;Kingdom Seychelles;Seychelles history
Seychelles, 1976, Indépendantes|Seychelles independence monument;Seychelles independence 1976;Victoria monument
Seychelles, 1993, Plusieurs partis|Several parties Seychelles;Several Seychelles;Seychelles history
Seychelles, 2020, L'opposition gagne|opposition wins Seychelles;Wavel Seychelles;Ramkalawan Seychelles;Seychelles history
Sierra Leone, 1500, Les Temne et les Mendé|Temne Mende Sierra Leone;Temne Sierra Leone;Mende Sierra Leone;Sierra Leone history
Sierra Leone, 1792, Freetown|Freetown Sierra Leone;Former Sierra Leone;Canada Sierra Leone;Sierra Leone history
Sierra Leone, 1827, Fourah Bay|Fourah Bay Sierra Leone;Fourah Sierra Leone;Africa Sierra Leone;Sierra Leone history
Sierra Leone, 1961, Indépendante|Sierra Leone independence monument;Sierra Leone independence 1961;Freetown monument
Sierra Leone, 1991, La guerre des diamants|diamond war Sierra Leone;Eleven Sierra Leone;Sierra Leone history
Sierra Leone, 2002, La paix|Peace Sierra Leone;Sierra Leone history
Somalie, 1000, Mogadiscio la blanche|White Mogadishu Somalia;White Somalia;Mogadishu Somalia;Indian Somalia;Somalia history
Somalie, 1884, Deux puissances|powers Somalia;United Somalia;Kingdom Somalia;Italy Somalia;Somalia history
Somalie, 1899, Mohammed Abdullah Hassan|Mohammed Abdullah Hassan Somalia;Mohammed Somalia;Abdullah Somalia;Hassan Somalia;Somalia history
Somalie, 1960, Indépendante|Somalia independence monument;Somalia independence 1960;Mogadishu monument
Somalie, 1991, L'État s'effondre|state collapses Somalia;Siad Somalia;Barre Somalia;Somaliland Somalia;Somalia history
Somalie, 2012, Un nouveau gouvernement|government Somalia;Somalia history
Afrique du Sud, 1075, Mapungubwe|Mapungubwe South Africa;Great South Africa;Zimbabwe South Africa;South Africa history
Afrique du Sud, 1652, Le Cap|Cape Town South Africa;Cape South Africa;Town South Africa;South Africa history
Afrique du Sud, 1879, Isandhlwana|Isandlwana South Africa;Zulu South Africa;South Africa history
Afrique du Sud, 1910, L'Union sud-africaine|South Africa independence monument;South Africa independence 1910;Pretoria monument
Afrique du Sud, 1948, L'apartheid|Apartheid South Africa;South Africa history
Afrique du Sud, 1960, Sharpeville|Sharpeville South Africa;Police South Africa;Mandela South Africa;South Africa history
Afrique du Sud, 1976, Soweto|Soweto South Africa;Schoolchildren South Africa;Afrikaans South Africa;South Africa history
Afrique du Sud, 1994, Tout le monde vote|Everyone votes South Africa;Everyone South Africa;Nelson South Africa;Mandela South Africa;South Africa history
Soudan du Sud, 1500, Dinka, Nuer, Shilluk|Dinka Nuer Shilluk South Sudan;Dinka South Sudan;Nuer South Sudan;Shilluk South Sudan;South Sudan history
Soudan du Sud, 1899, Avec le Soudan|Sudan;United South Sudan;Kingdom South Sudan;Egypt South Sudan;South Sudan history
Soudan du Sud, 1955, La guerre contre le nord|War north South Sudan;South Sudan history
Soudan du Sud, 2011, Indépendant|South Sudan independence monument;South Sudan independence 2011;Juba monument
Soudan du Sud, 2013, La guerre civile|Civil war South Sudan;Civil South Sudan;South Sudan history
Soudan du Sud, 2018, Un accord de paix|peace deal South Sudan;South Sudan history
Soudan, 747 av JC, Koush|Kush Sudan;Egypt Sudan;Sudan history
Soudan, 1885, Le Mahdi prend Khartoum|Mahdi Khartoum Sudan;Mahdi Sudan;Khartoum Sudan;Egyptians Sudan;Sudan history
Soudan, 1898, Omdourman|Omdurman Sudan;Sudanese Sudan;Sudan history
Soudan, 1956, Indépendant|Sudan independence monument;Sudan independence 1956;Khartoum monument
Soudan, 2003, Le Darfour|Darfur Sudan;Sudan history
Soudan, 2011, Le sud s'en va|south leaves Sudan;Sudan history
Soudan, 2023, La guerre des généraux|generals war Sudan;Sudan history
Tanzanie, 1000, Kilwa et Zanzibar|Kilwa Zanzibar Tanzania;Kilwa Tanzania;Zanzibar Tanzania;Gold Tanzania;Tanzania history
Tanzanie, 1885, L'Afrique orientale allemande|German East Africa Tanzania;Maji Tanzania;Tanzania history
Tanzanie, 1919, Le Tanganyika britannique|British Tanganyika Tanzania;Tanganyika Tanzania;Germany Tanzania;Tanzania history
Tanzanie, 1961, Indépendant|Tanzania independence monument;Tanzania independence 1961;Dodoma monument
Tanzanie, 1964, La Tanzanie|Tanzania;Tanganyika Tanzania;Zanzibar Tanzania;Tanzania history
Tanzanie, 1967, L'Ujamaa|Ujamaa Tanzania;Nyerere Tanzania;Swahili Tanzania;Tanzania history
Tanzanie, 2021, Samia Suluhu Hassan|Samia Suluhu Hassan Tanzania;Samia Tanzania;Suluhu Tanzania;Hassan Tanzania;Tanzania history
Togo, 1600, Les Ewe et les Batammariba|Ewe Batammariba Togo;Batammariba Togo;Togo history
Togo, 1884, Le Togoland allemand|German Togoland Togo;Togoland Togo;King Togo;Mlapa Togo;Togo history
Togo, 1916, Partagé|Split Togo;United Togo;Kingdom Togo;Ghana Togo;Togo history
Togo, 1960, Indépendant|Togo independence monument;Togo independence 1960;Lomé monument
Togo, 1967, Eyadéma|Eyadéma Togo;Faure Togo;Gnassingbé Togo;Togo history
Togo, 2024, Une nouvelle constitution|constitution Togo;Real Togo;Togo history
Tunisie, 814 av JC, Carthage|Carthage Tunisia;Rome Tunisia;Tunisia history
Tunisie, 1846, L'esclavage aboli|Slavery abolished Tunisia;Slavery Tunisia;Tunisia history
Tunisie, 1881, Protectorat français|French protectorate Tunisia;Treaty Tunisia;Bardo Tunisia;Tunisia history
Tunisie, 1956, Indépendante|Tunisia independence monument;Tunisia independence 1956;Tunis monument
Tunisie, 1956, Les droits des femmes|Women rights Tunisia;Women Tunisia;Polygamy Tunisia;Tunisia history
Tunisie, 2011, La révolution|revolution Tunisia;Arab Tunisia;Tunisia history
Tunisie, 2021, Kaïs Saïed prend tous les pouvoirs|Kais Saied power Tunisia;Kais Tunisia;Saied Tunisia;Tunisia history
Ouganda, 1400, Le Buganda|Buganda Uganda;Lake Uganda;Victoria Uganda;Uganda history
Ouganda, 1894, Protectorat britannique|British protectorate Uganda;Buganda Uganda;Uganda history
Ouganda, 1962, Indépendant|Uganda independence monument;Uganda independence 1962;Kampala monument
Ouganda, 1972, Idi Amin expulse les Asiatiques|Idi Amin expels Asians Uganda;Amin Uganda;Asians Uganda;Uganda history
Ouganda, 1979, Kampala libérée|Kampala freed Uganda;Kampala Uganda;Tanzania Uganda;Amin Uganda;Uganda history
Ouganda, 1986, Museveni|Museveni Uganda;Uganda history
Zambie, 1665, Lunda et Lozi|Lunda Lozi Zambia;Lunda Zambia;Lozi Zambia;Kingdoms Zambia;Zambia history
Zambie, 1890, La compagnie de Cecil Rhodes|Cecil Rhodes company Zambia;Cecil Zambia;Rhodes Zambia;Northern Zambia;Zambia history
Zambie, 1964, Indépendante|Zambia independence monument;Zambia independence 1964;Lusaka monument
Zambie, 1975, Le train de la liberté|freedom railway Zambia;China Zambia;Tanzania Zambia;Zambia history
Zambie, 1991, Kaunda s'incline|Kaunda bows Zambia;Kaunda Zambia;Beaten Zambia;Zambia history
Zimbabwe, 1220, Le Grand Zimbabwe|Great Zimbabwe;Zimbabwe history
Zimbabwe, 1890, La Rhodésie|Rhodesia Zimbabwe;Cecil Zimbabwe;Rhodes Zimbabwe;Chimurenga Zimbabwe;Zimbabwe history
Zimbabwe, 1965, La minorité blanche seule|white minority alone Zimbabwe;Smith Zimbabwe;Zimbabwe history
Zimbabwe, 1980, Indépendant|Zimbabwe independence monument;Zimbabwe independence 1980;Harare monument
Zimbabwe, 2000, Les terres reprises|Land Zimbabwe;Zimbabwe history
Zimbabwe, 2008, L'argent ne vaut plus rien|Money worthless Zimbabwe;Money Zimbabwe;Zimbabwe history
"""

# nom | page Wikipédia | recherche
ROYAUMES = """
Égypte des pharaons|Égypte antique|Egypt of the pharaohs history
Royaume de Kerma|Royaume de Kerma|Kerma history
Royaume de Koush|Royaume de Koush|Kush history
Culture de Nok|Culture Nok|Nok culture history
Carthage|Carthage|Carthage history
Numidie|Numidie|Numidia history
Maurétanie|Maurétanie|Mauretania history
Égypte des Ptolémées|Royaume lagide|Ptolemaic Egypt history
Royaume d'Aksoum|Royaume d'Aksoum|Aksum history
Nobatie|Nobatie|Nobatia history
Makurie|Makurie|Makuria history
Alodie|Alodie|Alodia history
Empire du Ghana|Empire du Ghana|Ghana Empire history
Royaume de Gao|Empire de Gao|Gao Kingdom history
Tekrour|Tekrour|Takrur history
Royaume du Kanem|Royaume du Kanem|Kanem history
Royaume des Idrissides|Idrissides|Idrisid kingdom history
Royaume des Aghlabides|Aghlabides|Aghlabid kingdom history
Califat fatimide|Fatimides|Fatimid Caliphate history
Empire almoravide|Almoravides|Almoravid Empire history
Empire almohade|Almohades|Almohad Caliphate history
Ifé|Ifé|Ife history
Royaume de Nri|Royaume de Nri|Nri history
Cités haoussa|Royaumes haoussas|Hausa city-states history
Cités swahilies|Sultanat de Kilwa|Swahili city-states history
Mapungubwe|Royaume de Mapungubwe|Mapungubwe history
Grand Zimbabwe|Grand Zimbabwe|Great Zimbabwe history
Royaume zagoué|Dynastie Zagoué|Zagwe kingdom history
Empire éthiopien|Empire éthiopien|Ethiopian Empire history
Sultanat ayyoubide|Ayyoubides|Ayyubid Sultanate history
Sultanat mamelouk|Sultanat mamelouk d'Égypte|Mamluk Sultanate history
Royaume des Hafsides|Hafsides|Hafsid kingdom history
Royaume des Mérinides|Mérinides|Marinid kingdom history
Empire du Mali|Empire du Mali|Mali Empire history
Empire du Djolof|Empire du Djolof|Jolof Empire history
Empire songhaï|Empire songhaï|Songhai Empire history
Empire du Bornou|Empire du Bornou|Bornu Empire history
Royaume du Bénin|Royaume du Bénin|Benin history
Royaume du Kongo|Royaume du Kongo|Kongo history
Royaume de Loango|Royaume de Loango|Loango history
Ndongo et Matamba|Royaume de Matamba|Ndongo and Matamba history
Monomotapa|Empire du Monomotapa|Mutapa history
Empire rozvi|Empire rozvi|Rozvi Empire history
Buganda|Buganda|Buganda history
Royaume du Rwanda|Royaume du Rwanda|Rwanda history
Sultanat d'Adal|Sultanat d'Adal|Adal Sultanate history
Sultanat d'Ajuran|État Ajuran|Ajuran Sultanate history
Sultanat de Sennar|Sultanat de Sennar|Sennar history
Sultanat du Darfour|Sultanat du Darfour|Darfur history
Royaume du Ouaddaï|Royaume du Ouaddaï|Wadai history
Maroc des Saadiens|Saadiens|Saadi Morocco history
Maroc des Alaouites|Dynastie alaouite|Alaouite Morocco history
Régence d'Alger|Régence d'Alger|Regency of Algiers history
Tunisie des beys|Beylicat de Tunis|Beylik of Tunis history
Royaume d'Oyo|Empire d'Oyo|Oyo Empire history
Royaume du Dahomey|Royaume du Dahomey|Dahomey history
Empire ashanti|Empire ashanti|Asante Empire history
Royaume bambara de Ségou|Royaume bambara de Ségou|Bamana Empire of Segu history
Empire de Kong|Empire de Kong|Kong Empire history
Royaumes mossi|Royaumes mossis|Mossi kingdoms history
Empire luba|Empire Luba|Luba Empire history
Empire lunda|Empire Lunda|Lunda Empire history
Royaume kuba|Royaume Kuba|Kuba Kingdom history
Royaume de Madagascar|Royaume de Madagascar|Madagascar history
Royaumes sakalava|Sakalava|Sakalava kingdoms history
Califat de Sokoto|Califat de Sokoto|Sokoto Caliphate history
Empire du Macina|Empire du Macina|Massina Empire history
Empire toucouleur|Empire toucouleur|Toucouleur Empire history
Empire de Samori|Empire wassoulou|Wassoulou Empire history
Royaume zoulou|Royaume zoulou|Zulu Kingdom history
Royaume du Lesotho|Lesotho|Basutoland history
Royaume ndébélé|Royaume Ndébélé du Nord|Ndebele Kingdom history
Royaume de Gaza|Royaume de Gaza|Gaza Empire history
Égypte de Méhémet Ali|Méhémet Ali|Egypt of Muhammad Ali history
Sultanat de Zanzibar|Sultanat de Zanzibar|Zanzibar history
Liberia|Liberia|Liberia history
État mahdiste|Mahdisme|Mahdist State history
"""

# titre | page Wikipédia | recherche
MOMENTS = """
Au milieu de tout|Pangée|Lystrosaurus fossil Karoo
L'Amérique du Sud s'en va|Ouverture de l'océan Atlantique sud|Skeleton Coast Namibia aerial
Le géant des rivières|Spinosaurus|Spinosaurus skeleton
La grande fente|Vallée du Grand Rift|Great Rift Valley Kenya escarpment
Toumaï|Sahelanthropus tchadensis|Sahelanthropus tchadensis skull
Les premiers outils|Lomekwi 3|Lomekwi stone tool
Lucy|Lucy (australopithèque)|Lucy skeleton Australopithecus afarensis AL 288-1
Nous|Djebel Irhoud|Jebel Irhoud skull Homo sapiens
Le premier dessin|Grotte de Blombos|Blombos Cave ochre engraved
Le grand départ|Origine africaine de l'homme moderne|Bab-el-Mandeb strait satellite
Le Sahara est vert|Sahara vert|Tadrart Acacus giraffe rock engraving
La pirogue de Dufuna|Pirogue de Dufuna|Dugout canoe Lake Chad
Un livre d'images dans la roche|Tassili n'Ajjer|Tassili n'Ajjer rock painting cattle
Le désert revient|Sahara|Sahara dunes Erg Chebbi
La grande pyramide|Pyramide de Khéops|Great Pyramid of Giza
Kerma, rivale de l'Égypte|Royaume de Kerma|Deffufa Kerma
La longue marche des langues|Expansion bantoue|Bantu village Congo river
Carthage, reine de la mer|Carthage|Carthage ruins Antonine baths Tunisia
Les pharaons venus du Soudan|XXVe dynastie égyptienne|Meroe pyramids Sudan
Les visages de Nok|Culture Nok|Nok terracotta sculpture
Aksoum entre Rome et l'Inde|Royaume d'Aksoum|Obelisk of Axum stele
Venus d'Indonésie en bateau|Peuplement de Madagascar|Outrigger canoe Vezo Madagascar
L'or contre le sel|Empire du Ghana|Salt caravan Sahara camels
Des églises taillées dans la roche|Églises rupestres de Lalibela|Church of Saint George Lalibela
Le voyage de Mansa Moussa|Kanga Moussa|Catalan Atlas Mansa Musa
Kilwa, port de l'océan Indien|Sultanat de Kilwa|Kilwa Kisiwani Great Mosque
Les murs du Grand Zimbabwe|Grand Zimbabwe|Great Zimbabwe Great Enclosure
Une girafe pour l'empereur de Chine|Zheng He|Tribute giraffe Shen Du Bengal attendant
Les bronzes du royaume du Bénin|Bronzes du Bénin|Benin bronze plaque Metropolitan Museum
Tombouctou, ville des livres|Manuscrits de Tombouctou|Timbuktu manuscripts
Lagos, au Portugal|Traite atlantique|Mercado de Escravos Lagos Portugal
Le roi du Kongo proteste|Afonso Ier (roi du Kongo)|Kongo crucifix brass
Njinga tient tête|Njinga|Pungo Andongo black rocks Angola
La traversée|Traite atlantique|House of Slaves Goree door
La révolte de l'autre côté|Révolution haïtienne|Citadelle Laferriere Haiti
Revenir|Histoire du Liberia|Freetown Cotton Tree Sierra Leone
Sokoto et les nouveaux empires|Califat de Sokoto|Kano city walls gate
Le canal de Suez|Canal de Suez|Suez Canal 1869 opening
Berlin, sans les Africains|Conférence de Berlin|Berlin Conference 1884 engraving
La victoire d'Adoua|Bataille d'Adoua|Battle of Adwa Ethiopian painting
Le génocide des Herero et des Nama|Génocide des Héréros et des Namas|Waterberg plateau Namibia
Presque tout est pris|Partage de l'Afrique|Colonial railway Africa 1910
Soldats des autres|Massacre de Thiaroye|Tata sénégalais Chasselay
Le Ghana ouvre la voie|Indépendance du Ghana|Independence Arch Accra
Dix-sept pays en un an|Année de l'Afrique|Monument de l'indépendance Lomé
L'Algérie, après la guerre|Guerre d'Algérie|Maqam Echahid Algiers
Se parler d'une seule voix|Organisation de l'unité africaine|Africa Hall Addis Ababa
La fin du plus vieil empire|Guerres coloniales portugaises|Fortress São Miguel Luanda
Le génocide des Tutsi|Génocide des Tutsi au Rwanda|Kigali Genocide Memorial
Le vote de tous|Élections générales sud-africaines de 1994|Robben Island prison
Payer avec son téléphone|M-Pesa|M-Pesa shop Kenya
Cinquante-quatre pays|Soudan du Sud|Juba South Sudan White Nile
Une place à la table|Union africaine|African Union headquarters Addis Ababa
Le continent le plus jeune|Démographie de l'Afrique|Lagos skyline
"""

LIBRE = re.compile(r"^(cc0|cc[ -]by|public domain|pdm|pd\b|gfdl|fal\b|attribution|no restrictions|ogl|open government|licence ouverte|etalab)", re.I)
PAS_LIBRE = re.compile(r"\b(nc|nd)\b|fair use|non-free", re.I)
PAS_UNE_PHOTO = re.compile(r"flag|drapeau|coat.of.arms|armoiries|blason|\bmaps?\b|\bcarte|locat(ion|or)|logo|icon|signature|stub|wikt|wikidata|commons-|orthographic|\.(svg|pdf|webm|ogv|ogg|gif|tiff?|djvu|stl)$", re.I)
simple = lambda t: unicodedata.normalize("NFD", t.lower()).encode("ascii", "ignore").decode()
propre = lambda t: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", t or ""))).strip()[:200]


class Barre:
    """Une barre de chargement sur une seule ligne, avec le temps restant."""

    def __init__(self, titre, total):
        self.titre, self.total, self.fait, self.debut, self.dernier = titre, max(1, total), 0, time.time(), -1
        self.vivante = sys.stdout.isatty(); self.montrer("")

    def montrer(self, mot):
        part = self.fait / self.total; reste = ""
        if self.fait > 4 and self.fait < self.total:
            s = (time.time() - self.debut) / self.fait * (self.total - self.fait); reste = f" · reste {round(s / 60)} min" if s >= 90 else f" · reste {round(s)} s"
        if self.vivante:
            plein = round(24 * part); ligne = f"{self.titre} [{'█' * plein}{'░' * (24 - plein)}] {round(100 * part):3d} %  {self.fait}/{self.total}{reste}  {mot}"; large = shutil.get_terminal_size((100, 20)).columns - 1
            print("\r" + ligne[:large].ljust(large), end="", flush=True)
        elif int(part * 10) != self.dernier:  # pas un vrai terminal (IDLE, notebook) : une ligne tous les 10 %
            self.dernier = int(part * 10); print(f"{self.titre} {round(100 * part)} %{reste}", flush=True)

    def avancer(self, mot="", n=1):
        self.fait = min(self.total, self.fait + n); self.montrer(mot)

    def finir(self):
        self.fait = self.total; self.montrer("")
        if self.vivante:
            print()


BARRE = None


class Coupure(Exception):
    """Wikimedia ou la connexion ne répond plus, même après plusieurs essais."""


class Encombre(Exception):
    """La recherche est trop demandée en ce moment : on passe par un autre chemin."""


def patienter(s, mot):
    if BARRE and BARRE.vivante:
        BARRE.montrer(f"{mot}, j'attends {s} s…")
    elif s >= 20:
        print(f"      {mot}, j'attends {s} s", flush=True)
    time.sleep(s)


def lire(url, essais=6):
    """Lit une adresse ; si Wikimedia demande de ralentir, attend puis recommence."""
    for k in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": AGENT}), timeout=60) as r:
                return r.read(), r.headers.get("Content-Type", "")
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504):
                raise
            demande = e.headers.get("Retry-After") or ""
            attente, mot = (min(60, int(demande) + 1) if demande.isdigit() else 10 * 2 ** k), "Wikimedia demande de ralentir"
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            attente, mot = 5 * 2 ** k, "Pas de réponse"
        if k < essais - 1:
            patienter(attente, mot)
    raise Coupure("Wikimedia ne répond plus")


def demander(site, q):
    """Une question à l'API de Wikipédia (fr, en) ou de Commons."""
    hote = "commons.wikimedia.org" if site == "commons" else f"{site}.wikipedia.org"
    for k in range(6):
        r = json.loads(lire(f"https://{hote}/w/api.php?" + urllib.parse.urlencode({"format": "json", "formatversion": 2, "maxlag": 5, **q}))[0])
        c = r.get("error", {}).get("code", "")
        if "too-busy" in c and k >= 2:  # rien ne sert d'insister : il y a d'autres chemins que la recherche
            raise Encombre()
        if c == "maxlag" or "too-busy" in c or c == "ratelimited":
            patienter(min(60, 4 * 2 ** k), "Wikimedia est encombré"); continue
        return r
    raise Coupure("Wikimedia est trop encombré")


def api(site, **q):
    """Réunit les réponses données en plusieurs morceaux."""
    tout, suite = {}, {}
    while True:
        r = demander(site, {"action": "query", **q, **suite})
        if "error" in r:
            return tout
        for cle, v in r.get("query", {}).items():
            if cle == "pages":
                for p in v:
                    tout.setdefault("pages", {}).setdefault(p["title"], {}).update(p)
            elif isinstance(v, list):
                tout.setdefault(cle, []).extend(v)
        # « iistart » ne mène qu'aux anciennes versions d'une image : seule la dernière nous intéresse
        if "continue" not in r or q.get("generator") or "iistart" in r["continue"] or r["continue"] == suite:
            return tout
        suite = r["continue"]


def par_lots(l, n):
    return [l[i:i + n] for i in range(0, len(l), n)]


def pages(langue, titres, barre=None):
    """titre demandé -> page (titre exact, image principale libre, début du texte, page dans l'autre langue)."""
    R = {}
    for lot in par_lots(list(dict.fromkeys(titres)), 20):
        r = api(langue, titles="|".join(lot), redirects=1, prop="pageimages|pageprops|extracts|langlinks", piprop="name", pilicense="free", pilimit=50, ppprop="disambiguation",
                exintro=1, explaintext=1, exlimit=20, lllang="en" if langue == "fr" else "fr", lllimit=500)
        suite = {x["from"]: x["to"] for c in ("normalized", "redirects") for x in r.get(c, [])}
        for t in lot:
            v = t
            for _ in range(4):
                v = suite.get(v, v)
            p = r.get("pages", {}).get(v)
            if p and not p.get("missing") and "disambiguation" not in p.get("pageprops", {}):
                R[t] = {"titre": p["title"], "image": p.get("pageimage"), "debut": p.get("extract", ""), "autre": (p.get("langlinks") or [{}])[0].get("title")}
        if barre:
            barre.avancer(n=len(lot))
        time.sleep(.2)
    return R


def chercher_page(nom, pays):
    """Quand la page n'existe pas sous ce nom : une recherche, gardée seulement si le nom de famille est dans le titre."""
    famille = [m for m in re.split(r"[^a-z]+", simple(nom)) if len(m) > 3]
    for s in api("fr", list="search", srsearch=f"{nom} {NOMS_PAYS.get(pays, '')}".strip(), srlimit=5).get("search", []):
        t = simple(s["title"])
        if famille and famille[-1] in t and sum(m in t for m in famille) >= min(2, len(famille)):
            return s["title"]


def images_de(langue, titre):
    """Les fichiers montrés dans une page, dans l'ordre."""
    r = demander(langue, {"action": "parse", "page": titre, "prop": "images", "redirects": 1})
    return [n.replace("_", " ") for n in r.get("parse", {}).get("images", []) if not PAS_UNE_PHOTO.search(n)]


def fiche(p):
    i = p["imageinfo"][0]; m = i.get("extmetadata") or {}; v = lambda c: str((m.get(c) or {}).get("value", ""))
    return {"image": p["title"].split(":", 1)[1].replace("_", " "), "rang": p.get("index", 0), "taille": (i.get("width", 0), i.get("height", 0)), "genre": i.get("mime", ""), "adresses": [a for a in (i.get("thumburl"), i.get("url")) if a],
            "auteur": propre(v("Artist")) or "auteur inconnu", "licence": propre(v("LicenseShortName")), "lien_licence": v("LicenseUrl"), "page_photo": i.get("descriptionurl", "")}


INFOS = dict(prop="imageinfo", iiprop="url|extmetadata|mime|size", iiextmetadatalanguage="en")


def fiches(langue, noms, largeur):
    """Les fiches de ces fichiers, dans le même ordre."""
    R = {}
    for lot in par_lots(list(dict.fromkeys(noms)), 40):
        for p in api(langue, titles="|".join("File:" + n for n in lot), iiurlwidth=largeur, **INFOS).get("pages", {}).values():
            if p.get("imageinfo"):
                f = fiche(p); R[f["image"]] = f
    return [R[n] for n in dict.fromkeys(x.replace("_", " ") for x in noms) if n in R]


def chercher_photos(mots, largeur):
    """Une recherche sur Wikimedia Commons, les plus pertinentes d'abord."""
    r = api("commons", generator="search", gsrnamespace=6, gsrsearch=mots + " filetype:bitmap", gsrlimit=20, iiurlwidth=largeur, **INFOS)
    return sorted((fiche(p) for p in r.get("pages", {}).values() if p.get("imageinfo")), key=lambda f: f["rang"])


def photos_de_categorie(nom, largeur):
    """Les photos rangées dans la catégorie de ce nom sur Commons (sans passer par la recherche)."""
    r = api("commons", generator="categorymembers", gcmtitle="Category:" + nom, gcmtype="file", gcmlimit=40, iiurlwidth=largeur, **INFOS)
    return [fiche(p) for p in r.get("pages", {}).values() if p.get("imageinfo")]


def essayer(s, chemin):
    """Suit un chemin ; s'il est encombré, le note et laisse la place au suivant."""
    try:
        return chemin()
    except Encombre:
        s["incomplet"] = True; return []


def bonne(f, petit=False):
    w, h = f["taille"]
    return bool(LIBRE.match(f["licence"])) and not PAS_LIBRE.search(f["licence"]) and not PAS_UNE_PHOTO.search(f["image"]) and f["genre"] in ("image/jpeg", "image/png", "image/webp") and (petit or w >= 800 and .6 < w / max(1, h) < 3.2)


ECHECS = [0]  # photos refusées d'affilée


def telecharger(adresses, chemin):
    """Essaie la version réduite, puis l'original ; rend le fichier écrit. Une photo refusée n'arrête pas les autres."""
    for a in adresses:
        try:
            octets, genre = lire(a, 3); ECHECS[0] = 0
        except urllib.error.HTTPError:
            continue
        except Coupure:
            ECHECS[0] += 1
            if ECHECS[0] >= 8:
                raise
            return None
        ext = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}.get(genre.split(";")[0].strip())
        if ext and len(octets) > 1000:
            f = chemin.with_name(chemin.name + ext); f.write_bytes(octets); return f


def lire_table(f):
    return list(csv.DictReader(open(f, encoding="utf-8-sig", newline=""), delimiter=";")) if f.exists() else []


def ecrire_table(f, lignes, colonnes):
    with open(f, "w", encoding="utf-8-sig", newline="") as s:
        w = csv.DictWriter(s, colonnes, delimiter=";", extrasaction="ignore"); w.writeheader(); w.writerows(sorted(lignes, key=lambda x: (x["genre"], simple(x["sujet"]), x.get("fichier", ""))))


nom_de_fichier = lambda t: re.sub(r"\s+", " ", re.sub(r'[\\/:*?"<>|«»]', "", t.replace("’", "'"))).strip(" .")[:110]
lignes = lambda t: [l.split("|") for l in t.strip().splitlines()]


def sujets():
    """Tout ce qu'il faut illustrer."""
    for nom, titre, pays in lignes(PERSONNES):
        yield {"genre": "personnes", "sujet": nom, "page": titre or nom, "pays": pays}
    for code, nom, mots in lignes(PAYS_PHOTOS):
        yield {"genre": "pays", "sujet": nom, "recherches": mots.split(";"), "partage": True}
    for nom, mots in lignes(ETAPES):
        yield {"genre": "etapes", "sujet": nom, "recherches": mots.split(";")}
    for nom, page, mots in lignes(ROYAUMES):
        yield {"genre": "royaumes", "sujet": nom, "page": page, "recherches": [mots]}
    for nom, page, mots in lignes(MOMENTS):
        yield {"genre": "moments", "sujet": nom, "recherches": [mots], "page": page}


def preparer_personnes(l):
    """Trouve la page de chaque personne, par lots de vingt."""
    global BARRE
    BARRE = Barre("Les pages  ", len(l)); P = pages("fr", [s["page"] for s in l], BARRE); BARRE.finir()
    manque = [s for s in l if s["page"] not in P]
    if manque:
        BARRE = Barre("Recherche  ", len(manque)); autres = {}
        for s in manque:
            t = essayer(s, lambda: chercher_page(s["sujet"], s["pays"])); BARRE.avancer(s["sujet"]); time.sleep(.2)
            if t:
                autres[s["sujet"]] = t
        BARRE.finir(); Q = pages("fr", list(autres.values()))
        for s in manque:
            if autres.get(s["sujet"]) in Q:
                s["trouvee"], s["doute"] = Q[autres[s["sujet"]]], True
    for s in l:
        if s["page"] in P:
            s["trouvee"] = P[s["page"]]
        if s.get("trouvee") and s["pays"]:
            d = s["trouvee"]["debut"].lower().replace("’", "'"); s["doute"] = s.get("doute") or not any(m in d for m in PAYS[s["pays"]].split())


def candidates(s):
    """Les photos possibles d'un sujet, la meilleure d'abord."""
    g = LARGEUR[s["genre"]]; n = COMBIEN[s["genre"]]
    if s["genre"] == "personnes":
        x = s.get("trouvee")
        if not x:
            return []
        s["lien"] = "https://fr.wikipedia.org/wiki/" + urllib.parse.quote(x["titre"].replace(" ", "_"))
        mots = [m for m in re.split(r"[^a-z]+", simple(s["sujet"])) if len(m) > 3 and m not in ("mohamed", "mohammed", "ahmed", "john", "jean", "joseph", "william")]
        elle = lambda f: any(m in simple(f) for m in mots); noms = [x["image"]] if x["image"] and not PAS_UNE_PHOTO.search(x["image"]) else []; noms += [f for f in images_de("fr", x["titre"]) if elle(f)]
        R = [f for f in fiches("fr", noms, g) if bonne(f, True)]
        if len(R) < n and x["autre"]:
            y = pages("en", [x["autre"]]).get(x["autre"]) or {}; noms = [y["image"]] if y.get("image") and not R and not PAS_UNE_PHOTO.search(y["image"]) else []
            R += [f for f in fiches("en", noms + [f for f in images_de("en", x["autre"]) if elle(f)], g) if bonne(f, True)]
        return R
    R = []
    if s["genre"] == "royaumes" and s.get("page"):
        R = [f for f in essayer(s, lambda: fiches("fr", images_de("fr", s["page"])[:40], g)) if bonne(f)]
    for mots in s["recherches"]:
        if len(R) >= n and not s.get("partage"):
            break
        l = [f for f in essayer(s, lambda: chercher_photos(mots, g)) if bonne(f)]; time.sleep(.3)
        R += l[:2] if s.get("partage") else l
    if s["genre"] == "moments" and s.get("page") and len(R) < n:
        R += [f for f in essayer(s, lambda: fiches("fr", images_de("fr", s["page"])[:40], g)) if bonne(f)]
    if s.get("incomplet") and len(R) < n and s["genre"] in ("pays", "etapes"):  # la recherche est encombrée : les catégories de Commons
        for mots in s["recherches"]:
            R += [f for f in essayer(s, lambda: photos_de_categorie(mots, g)) if bonne(f)]
            if len(R) >= n:
                break
    return R


def empaqueter():
    """Le dossier « envoi » : des fichiers zip de 25 Mo au plus."""
    E = DOSSIER / "envoi"; shutil.rmtree(E, ignore_errors=True); E.mkdir()
    for d in [*COMBIEN, "a_verifier"]:
        parts, poids = [[]], 0
        for f in sorted((DOSSIER / d).glob("*")):
            t = f.stat().st_size
            if parts[-1] and poids + t > 25e6:
                parts.append([]); poids = 0
            parts[-1].append(f); poids += t
        for i, l in enumerate(parts, 1):
            if l:
                with zipfile.ZipFile(E / (f"{d} {i}.zip" if len(parts) > 1 else f"{d}.zip"), "w") as z:
                    for f in l + [DOSSIER / "credits.csv"]:
                        z.write(f, f.relative_to(DOSSIER).as_posix())


def main():
    global BARRE
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except AttributeError:
        pass
    choix = [simple(a) for a in sys.argv[1:]]; inconnus = [c for c in choix if c not in COMBIEN and c != "essai" and not c.isdigit()]
    if inconnus:
        print(f"Je ne connais pas « {inconnus[0]} ». Au choix : {', '.join(COMBIEN)}, essai."); return
    for c in choix:
        if c.isdigit():
            COMBIEN.update({g: max(1, int(c)) for g in COMBIEN})
    genres = [c for c in choix if c in COMBIEN] or list(COMBIEN); S = [s for s in sujets() if s["genre"] in genres]
    if "essai" in choix:
        S = [s for g in genres for s in [x for x in S if x["genre"] == g][:3]]
    for d in [*COMBIEN, "a_verifier"]:
        (DOSSIER / d).mkdir(parents=True, exist_ok=True)
    COL, COL2 = ["genre", "sujet", "fichier", "auteur", "licence", "lien_licence", "page_photo", "page_wikipedia"], ["genre", "sujet", "raison", "page_wikipedia"]
    journal = DOSSIER / "avancement.json"; faits = set(json.loads(journal.read_text("utf-8"))) if journal.exists() else set()
    credits = []
    for x in lire_table(DOSSIER / "credits.csv"):
        f = Path(x["fichier"])
        if f.parts[0] == "a_verifier" and (DOSSIER / "personnes" / f.name).exists():  # vérifiée et déplacée à la main
            x["fichier"] = f"personnes/{f.name}"
        if (DOSSIER / x["fichier"]).exists():
            credits.append(x)
    absents = {(x["genre"], x["sujet"]): x for x in lire_table(DOSSIER / "sans_photo.csv")}
    cle = lambda s: f"{s['genre']}|{s['sujet']}"; reste = [s for s in S if cle(s) not in faits]
    print(f"{len(S)} sujets, {len(S) - len(reste)} déjà faits, {len(reste)} à faire. Tu peux arrêter avec Ctrl+C et relancer plus tard.\n")

    def noter():
        ecrire_table(DOSSIER / "credits.csv", credits, COL); ecrire_table(DOSSIER / "sans_photo.csv", absents.values(), COL2); journal.write_text(json.dumps(sorted(faits), ensure_ascii=False), "utf-8")
    fini = False
    try:
        l = [s for s in reste if s["genre"] == "personnes"]
        if l:
            preparer_personnes(l)
        BARRE = Barre("Les photos ", len(reste))
        for k, s in enumerate(reste, 1):
            BARRE.montrer(s["sujet"]); deja = [c for c in credits if (c["genre"], c["sujet"]) == (s["genre"], s["sujet"])]; vues, n = {c["page_photo"] for c in deja}, len(deja); dossier = DOSSIER / ("a_verifier" if s.get("doute") else s["genre"])
            for f in candidates(s):
                if f["page_photo"] in vues or n >= COMBIEN[s["genre"]]:
                    continue
                vues.add(f["page_photo"]); suffixe = f" {n + 1}" if n or s["genre"] != "personnes" else ""; e = telecharger(f["adresses"], dossier / (nom_de_fichier(s["sujet"]) + suffixe)); time.sleep(PAUSE)
                if e:
                    n += 1; chemin = e.relative_to(DOSSIER).as_posix(); credits[:] = [c for c in credits if c["fichier"] != chemin]; credits.append({**f, "genre": s["genre"], "sujet": s["sujet"], "fichier": chemin, "page_wikipedia": s.get("lien", "")})
            absents.pop((s["genre"], s["sujet"]), None)
            if not n:
                absents[(s["genre"], s["sujet"])] = {"genre": s["genre"], "sujet": s["sujet"], "raison": "pas de page Wikipédia" if s["genre"] == "personnes" and not s.get("trouvee") else "pas de photo libre trouvée", "page_wikipedia": s.get("lien", "")}
            if n >= COMBIEN[s["genre"]] or not s.get("incomplet"):
                faits.add(cle(s))
            BARRE.avancer(s["sujet"])
            if k % 5 == 0:
                noter()
        BARRE.finir(); fini = True
    except KeyboardInterrupt:
        print("\n\nArrêté. Relance le script pour continuer.")
    except Coupure as e:
        print(f"\n\n{e}. Attends quelques minutes puis relance : le script reprend où il en était.")
    finally:
        noter()
    if fini:
        print("\nJe prépare les zip…"); empaqueter()
    print(f"\n{len(credits)} photos dans {DOSSIER}")
    k = sum(1 for s in reste if s.get("incomplet") and cle(s) not in faits)
    if k:
        print(f"   {k} sujets n'ont pas toutes leurs photos, car Wikimedia était encombré. Relance dans un moment pour compléter.")
    for g in COMBIEN:
        print(f"   {g} : {sum(1 for c in credits if c['genre'] == g)}")
    print(f"   à vérifier : {sum(1 for c in credits if c['fichier'].startswith('a_verifier'))}\n{len(absents)} sujets sans photo : voir sans_photo.csv")


if __name__ == "__main__":
    main()
    if os.name == "nt" and sys.stdin and sys.stdin.isatty():
        input("\nAppuie sur Entrée pour fermer.")

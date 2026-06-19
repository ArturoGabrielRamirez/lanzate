import { FileText } from 'lucide-react';

import { Link } from '@/i18n/navigation';
import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';

/**
 * Cookies Policy Page
 *
 * Public page displaying Lanzate's full Cookie Policy.
 * Content is fetched from the database when an admin has published it;
 * falls back to the complete static content otherwise.
 *
 * Layout: two-column on large screens — sticky sidebar TOC on the left
 * and scrollable content on the right.
 */
export default async function CookiesPolicyPage() {
    const legalContent = await getLegalContentService('COOKIES');

    if (legalContent?.content) {
        return (
            <section className="container mx-auto px-4 pt-20 md:pt-24 w-full">
                <div className="text-left flex flex-col gap-8">
                    <div>
                        <div className="flex items-center gap-2 text-primary">
                            <FileText />
                            <h2 className="text-2xl font-bold font-oswald">POLÍTICA DE COOKIES</h2>
                        </div>
                        <p className="text-muted-foreground font-quattrocento">
                            Versión publicada: <strong>{legalContent.version}</strong>
                        </p>
                    </div>
                    <div className="prose prose-sm max-w-none whitespace-pre-wrap text-sm leading-relaxed pb-16">
                        {legalContent.content}
                    </div>
                </div>
            </section>
        );
    }

    return (
        <section className="container mx-auto px-4 pt-20 md:pt-24 w-full">
            <div className="text-left flex flex-col gap-8">
                <div>
                    <div className="flex items-center gap-2 text-primary">
                        <FileText />
                        <h2 className="text-2xl font-bold font-oswald">POLÍTICA DE COOKIES</h2>
                    </div>
                    <p className="text-muted-foreground font-quattrocento">
                        Última actualización: <strong>30 de octubre de 2025</strong>
                    </p>
                </div>

                <div className="mb-8">
                    <h2 className="text-2xl font-bold mb-4">INTRODUCCIÓN</h2>
                    <div className="mb-4">
                        <p className="text-sm leading-relaxed mb-4">
                            Esta Política de Cookies explica cómo Lanzate (&quot;nosotros&quot;, &quot;nuestro&quot;, &quot;la Empresa&quot;) utiliza cookies y tecnologías similares cuando visitás nuestro sitio web <a href="https://www.lanzate.app" className="text-blue-600 hover:text-blue-800 underline">https://www.lanzate.app</a> y usás nuestra aplicación móvil Lanzate App (en conjunto, los &quot;Servicios&quot;).
                        </p>
                        <p className="text-sm leading-relaxed mb-4">
                            Esta política explica qué son estas tecnologías, por qué las usamos, y tus derechos para controlar nuestro uso de ellas.
                        </p>
                        <p className="text-sm leading-relaxed mb-4">
                            Esta Política de Cookies se complementa con nuestra <Link href="/privacy-policy" className="text-blue-600 hover:text-blue-800 underline">Política de Privacidad</Link> y nuestros <Link href="/terms-and-conditions" className="text-blue-600 hover:text-blue-800 underline">Términos y Condiciones</Link>. El uso de cookies está sujeto a la Ley 25.326 de Protección de Datos Personales de la República Argentina.
                        </p>
                        <p className="text-sm leading-relaxed mb-6">
                            Para más información sobre cómo procesamos tus datos personales, por favor revisá nuestra Política de Privacidad en <Link href="/privacy-policy" className="text-blue-600 hover:text-blue-800 underline">https://www.lanzate.app/privacy-policy</Link>.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-8">
                    <div className="md:sticky md:top-20 self-start mb-8 lg:mb-0">
                        <h2 className="text-2xl font-bold mb-6">ÍNDICE</h2>
                        <div className="space-y-2 text-sm">
                            <div><a href="#que-son-cookies" className="text-blue-600 hover:text-blue-800 underline">1. ¿QUÉ SON LAS COOKIES?</a></div>
                            <div><a href="#por-que-usamos" className="text-blue-600 hover:text-blue-800 underline">2. ¿POR QUÉ USAMOS COOKIES?</a></div>
                            <div><a href="#tipos-cookies" className="text-blue-600 hover:text-blue-800 underline">3. TIPOS DE COOKIES QUE USAMOS</a></div>
                            <div><a href="#cookies-esenciales" className="text-blue-600 hover:text-blue-800 underline">4. COOKIES ESENCIALES</a></div>
                            <div><a href="#cookies-rendimiento" className="text-blue-600 hover:text-blue-800 underline">5. COOKIES DE RENDIMIENTO Y ANALÍTICAS</a></div>
                            <div><a href="#cookies-funcionalidad" className="text-blue-600 hover:text-blue-800 underline">6. COOKIES DE FUNCIONALIDAD</a></div>
                            <div><a href="#cookies-publicidad" className="text-blue-600 hover:text-blue-800 underline">7. COOKIES DE PUBLICIDAD Y MARKETING</a></div>
                            <div><a href="#cookies-terceros" className="text-blue-600 hover:text-blue-800 underline">8. COOKIES DE TERCEROS</a></div>
                            <div><a href="#como-controlar" className="text-blue-600 hover:text-blue-800 underline">9. CÓMO CONTROLAR LAS COOKIES</a></div>
                            <div><a href="#app-movil" className="text-blue-600 hover:text-blue-800 underline">10. APLICACIÓN MÓVIL</a></div>
                            <div><a href="#actualizaciones" className="text-blue-600 hover:text-blue-800 underline">11. ACTUALIZACIONES DE ESTA POLÍTICA</a></div>
                            <div><a href="#contacto" className="text-blue-600 hover:text-blue-800 underline">12. CONTACTO</a></div>
                        </div>
                    </div>

                    <div className="pb-16">
                        <section id="que-son-cookies" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">1. ¿QUÉ SON LAS COOKIES?</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Las cookies son pequeños archivos de datos que se colocan en tu computadora o dispositivo móvil cuando visitás un sitio web. Las cookies son ampliamente utilizadas por los propietarios de sitios web para hacer que sus sitios funcionen, o para que funcionen de manera más eficiente, así como para proporcionar información estadística.</p>
                                <p>Las cookies establecidas por el propietario del sitio web (en este caso, Lanzate) se llaman &quot;cookies propias&quot; o &quot;cookies de primera parte&quot;. Las cookies establecidas por partes distintas al propietario del sitio web se llaman &quot;cookies de terceros&quot;.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Tecnologías Similares</h3>
                                <p>También usamos otras tecnologías similares como web beacons (a veces llamados &quot;píxeles de seguimiento&quot; o &quot;gifs transparentes&quot;). Estos son archivos gráficos diminutos que contienen un identificador único que nos permite reconocer cuando alguien visitó nuestros Servicios o abrió un correo electrónico que le enviamos.</p>
                                <p className="mt-4">Conforme a la Ley 25.326 y las disposiciones de la DNPDP, el uso de cookies que recolecten datos personales requiere de tu consentimiento informado, excepto para aquellas estrictamente necesarias para el funcionamiento del servicio.</p>
                            </div>
                        </section>

                        <section id="por-que-usamos" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">2. ¿POR QUÉ USAMOS COOKIES?</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Usamos cookies propias y de terceros por varias razones:</p>
                                <ul className="list-disc ml-6 space-y-2">
                                    <li><strong>Funcionalidad esencial:</strong> Algunas cookies son requeridas por razones técnicas para que nuestros Servicios operen. Estas cookies no requieren tu consentimiento según la legislación argentina.</li>
                                    <li><strong>Rendimiento y análisis:</strong> Otras cookies nos permiten rastrear y orientar los intereses de nuestros usuarios para mejorar la experiencia. Estas cookies requieren tu consentimiento.</li>
                                    <li><strong>Personalización:</strong> Las cookies nos ayudan a proporcionarte contenido personalizado y recordar tus preferencias. Requieren tu consentimiento.</li>
                                    <li><strong>Seguridad:</strong> Las cookies nos ayudan a identificar y prevenir riesgos de seguridad.</li>
                                    <li><strong>Publicidad:</strong> Terceros sirven cookies a través de nuestros Servicios con fines publicitarios. Estas cookies siempre requieren tu consentimiento.</li>
                                </ul>
                            </div>
                        </section>

                        <section id="tipos-cookies" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">3. TIPOS DE COOKIES QUE USAMOS</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <h3 className="text-lg font-bold mb-3 mt-6">Por Duración</h3>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Cookies de Sesión:</strong> Estas cookies son temporales y se eliminan cuando cerrás tu navegador.</p>
                                </div>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Cookies Persistentes:</strong> Estas cookies permanecen en tu dispositivo por un período de tiempo establecido o hasta que las eliminés manualmente.</p>
                                </div>
                                <h3 className="text-lg font-bold mb-3 mt-6">Por Finalidad</h3>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Cookies Estrictamente Necesarias:</strong> Esenciales para el funcionamiento de nuestros Servicios. No requieren consentimiento según la legislación argentina.</p>
                                </div>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Cookies de Rendimiento:</strong> Recolectan información sobre cómo los visitantes usan nuestros Servicios. Requieren tu consentimiento.</p>
                                </div>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Cookies de Funcionalidad:</strong> Permiten que nuestros Servicios recuerden las elecciones que hacés. Requieren tu consentimiento.</p>
                                </div>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Cookies de Publicidad/Marketing:</strong> Se utilizan para entregar anuncios relevantes para vos. Siempre requieren tu consentimiento.</p>
                                </div>
                            </div>
                        </section>

                        <section id="cookies-esenciales" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">4. COOKIES ESENCIALES</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Estas cookies son estrictamente necesarias para proporcionarte servicios disponibles a través de nuestros Servicios y para usar algunas de sus características, como el acceso a áreas seguras. Debido a que estas cookies son estrictamente necesarias para entregar los Servicios, no podés rechazarlas sin afectar el funcionamiento de nuestros Servicios.</p>
                                <p className="rounded-lg"><strong>Base Legal:</strong> Estas cookies no requieren tu consentimiento conforme a la legislación argentina.</p>
                                <div className="overflow-x-auto">
                                    <table className="min-w-full border border-primary p-4 mt-4">
                                        <thead className="bg-accent">
                                            <tr>
                                                <th className="px-4 py-2 border-b text-left font-bold">Nombre de Cookie</th>
                                                <th className="px-4 py-2 border-b text-left font-bold">Finalidad</th>
                                                <th className="px-4 py-2 border-b text-left font-bold">Duración</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr>
                                                <td className="px-4 py-2 border-b">lanzate_session</td>
                                                <td className="px-4 py-2 border-b">Mantiene tu sesión de inicio de sesión activa</td>
                                                <td className="px-4 py-2 border-b">Sesión</td>
                                            </tr>
                                            <tr>
                                                <td className="px-4 py-2 border-b">csrf_token</td>
                                                <td className="px-4 py-2 border-b">Protección de seguridad contra falsificación de solicitudes entre sitios (CSRF)</td>
                                                <td className="px-4 py-2 border-b">Sesión</td>
                                            </tr>
                                            <tr>
                                                <td className="px-4 py-2 border-b">cookie_consent</td>
                                                <td className="px-4 py-2 border-b">Recuerda tus preferencias de cookies</td>
                                                <td className="px-4 py-2 border-b">1 año</td>
                                            </tr>
                                            <tr>
                                                <td className="px-4 py-2 border-b">auth_token</td>
                                                <td className="px-4 py-2 border-b">Token de autenticación para mantener tu sesión segura</td>
                                                <td className="px-4 py-2 border-b">7 días</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </section>

                        <section id="cookies-rendimiento" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">5. COOKIES DE RENDIMIENTO Y ANALÍTICAS</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Estas cookies recolectan información sobre cómo los visitantes usan nuestros Servicios. Toda la información que estas cookies recolectan es agregada y, por lo tanto, anónima.</p>
                                <p className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary">
                                    <strong>Tu Consentimiento:</strong> Estas cookies requieren tu consentimiento explícito. Podés aceptarlas o rechazarlas a través del panel de gestión de cookies.
                                </p>
                                <div className="overflow-x-auto">
                                    <table className="min-w-full border border-primary p-4 mt-4">
                                        <thead className="bg-accent">
                                            <tr>
                                                <th className="px-4 py-2 border-b text-left font-bold">Nombre de Cookie</th>
                                                <th className="px-4 py-2 border-b text-left font-bold">Proveedor</th>
                                                <th className="px-4 py-2 border-b text-left font-bold">Finalidad</th>
                                                <th className="px-4 py-2 border-b text-left font-bold">Duración</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr>
                                                <td className="px-4 py-2 border-b">_ga</td>
                                                <td className="px-4 py-2 border-b">Google Analytics</td>
                                                <td className="px-4 py-2 border-b">Distingue usuarios únicos</td>
                                                <td className="px-4 py-2 border-b">2 años</td>
                                            </tr>
                                            <tr>
                                                <td className="px-4 py-2 border-b">_gid</td>
                                                <td className="px-4 py-2 border-b">Google Analytics</td>
                                                <td className="px-4 py-2 border-b">Distingue usuarios para estadísticas diarias</td>
                                                <td className="px-4 py-2 border-b">24 horas</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </section>

                        <section id="cookies-funcionalidad" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">6. COOKIES DE FUNCIONALIDAD</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Estas cookies permiten que nuestros Servicios recuerden las elecciones que hacés (como tu nombre de usuario, idioma o la región en la que te encontrás) y proporcionan características mejoradas y más personales.</p>
                                <p className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary">
                                    <strong>Tu Consentimiento:</strong> Estas cookies requieren tu consentimiento. Podés gestionarlas a través del panel de preferencias de cookies.
                                </p>
                                <div className="overflow-x-auto">
                                    <table className="min-w-full border border-primary p-4 mt-4">
                                        <thead className="bg-accent">
                                            <tr>
                                                <th className="px-4 py-2 border-b text-left font-bold">Nombre de Cookie</th>
                                                <th className="px-4 py-2 border-b text-left font-bold">Finalidad</th>
                                                <th className="px-4 py-2 border-b text-left font-bold">Duración</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr>
                                                <td className="px-4 py-2 border-b">language_preference</td>
                                                <td className="px-4 py-2 border-b">Recuerda tu selección de idioma</td>
                                                <td className="px-4 py-2 border-b">1 año</td>
                                            </tr>
                                            <tr>
                                                <td className="px-4 py-2 border-b">theme_preference</td>
                                                <td className="px-4 py-2 border-b">Recuerda tu preferencia de tema (modo oscuro/claro)</td>
                                                <td className="px-4 py-2 border-b">1 año</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </section>

                        <section id="cookies-publicidad" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">7. COOKIES DE PUBLICIDAD Y MARKETING</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Estas cookies se utilizan para entregar anuncios más relevantes para vos y tus intereses. También se usan para limitar la cantidad de veces que ves un anuncio.</p>
                                <p className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary">
                                    <strong>Tu Consentimiento:</strong> Estas cookies siempre requieren tu consentimiento explícito. Sin tu consentimiento, no se instalarán ni activarán estas cookies.
                                </p>
                                <div className="overflow-x-auto">
                                    <table className="min-w-full border border-primary p-4 mt-4">
                                        <thead className="bg-accent">
                                            <tr>
                                                <th className="px-4 py-2 border-b text-left font-bold">Nombre de Cookie</th>
                                                <th className="px-4 py-2 border-b text-left font-bold">Proveedor</th>
                                                <th className="px-4 py-2 border-b text-left font-bold">Finalidad</th>
                                                <th className="px-4 py-2 border-b text-left font-bold">Duración</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr>
                                                <td className="px-4 py-2 border-b">_fbp</td>
                                                <td className="px-4 py-2 border-b">Facebook</td>
                                                <td className="px-4 py-2 border-b">Rastrea visitas a través de sitios web para publicidad dirigida</td>
                                                <td className="px-4 py-2 border-b">3 meses</td>
                                            </tr>
                                            <tr>
                                                <td className="px-4 py-2 border-b">_gcl_au</td>
                                                <td className="px-4 py-2 border-b">Google AdSense</td>
                                                <td className="px-4 py-2 border-b">Rastrea clics en anuncios y conversiones de Google Ads</td>
                                                <td className="px-4 py-2 border-b">3 meses</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                                <p className="mt-4"><strong>Opciones de Exclusión (Opt-Out):</strong> Podés excluirte de la publicidad dirigida visitando <a href="http://www.aboutads.info/choices/" className="text-blue-600 hover:text-blue-800 underline">Digital Advertising Alliance</a> o <a href="https://adssettings.google.com/" className="text-blue-600 hover:text-blue-800 underline">Configuración de Anuncios de Google</a>.</p>
                            </div>
                        </section>

                        <section id="cookies-terceros" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">8. COOKIES DE TERCEROS</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Además de nuestras propias cookies, también podemos usar varias cookies de terceros para reportar estadísticas de uso de los Servicios y entregar anuncios.</p>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Google Analytics:</strong> Usamos Google Analytics para analizar el uso de nuestros Servicios.</p>
                                    <p className="mt-2"><strong>Política de Privacidad:</strong> <a href="https://policies.google.com/privacy" className="text-blue-600 hover:text-blue-800 underline">Política de Privacidad de Google</a></p>
                                </div>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Facebook Pixel:</strong> Usamos Facebook Pixel para rastrear conversiones y crear audiencias para campañas publicitarias.</p>
                                    <p className="mt-2"><strong>Política de Privacidad:</strong> <a href="https://www.facebook.com/privacy/explanation" className="text-blue-600 hover:text-blue-800 underline">Política de Privacidad de Facebook</a></p>
                                </div>
                                <p className="mt-6"><strong>Importante:</strong> No controlamos las cookies de terceros y te recomendamos que revises las políticas de privacidad de estos terceros.</p>
                            </div>
                        </section>

                        <section id="como-controlar" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">9. CÓMO CONTROLAR LAS COOKIES</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Tenés derecho a decidir si aceptás o rechazás cookies. Conforme a la legislación argentina, te solicitaremos tu consentimiento explícito para las cookies no esenciales antes de que sean instaladas en tu dispositivo.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Panel de Gestión de Cookies</h3>
                                <p>Podés ejercer tus derechos sobre cookies configurando tus preferencias en el Panel de Gestión de Consentimiento de Cookies que aparece cuando visitás nuestros Servicios por primera vez.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Controles del Navegador</h3>
                                <p>Aquí tenés enlaces para configurar cookies en los navegadores más populares:</p>
                                <ul className="list-disc ml-6 space-y-2">
                                    <li><a href="https://support.google.com/chrome/answer/95647" className="text-blue-600 hover:text-blue-800 underline">Google Chrome</a></li>
                                    <li><a href="https://support.mozilla.org/es/kb/cookies-informacion-que-los-sitios-web-guardan-en-" className="text-blue-600 hover:text-blue-800 underline">Mozilla Firefox</a></li>
                                    <li><a href="https://support.microsoft.com/es-es/microsoft-edge/eliminar-las-cookies-en-microsoft-edge-63947406-40ac-c3b8-57b9-2a946a29ae09" className="text-blue-600 hover:text-blue-800 underline">Microsoft Edge</a></li>
                                    <li><a href="https://support.apple.com/es-es/HT201265" className="text-blue-600 hover:text-blue-800 underline">Safari</a></li>
                                </ul>
                                <h3 className="text-lg font-bold mb-3 mt-6">Consecuencias de Deshabilitar Cookies</h3>
                                <p>Si elegís deshabilitar o rechazar cookies, algunas funcionalidades de nuestros Servicios pueden no estar disponibles y es posible que tengas que iniciar sesión cada vez que visitás nuestro sitio.</p>
                            </div>
                        </section>

                        <section id="app-movil" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">10. APLICACIÓN MÓVIL</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Nuestra aplicación móvil puede usar tecnologías similares a las cookies, tales como:</p>
                                <ul className="list-disc ml-6 space-y-2">
                                    <li><strong>SDKs (Kits de Desarrollo de Software):</strong> SDKs de terceros que proporcionan servicios de análisis, informes de errores y servicios publicitarios.</li>
                                    <li><strong>Almacenamiento Local:</strong> Información almacenada localmente en tu dispositivo para recordar tus preferencias.</li>
                                    <li><strong>Identificadores de Dispositivo:</strong> Identificadores únicos asociados con tu dispositivo para fines analíticos.</li>
                                    <li><strong>Tokens de Sesión:</strong> Para mantener tu sesión activa de forma segura.</li>
                                </ul>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Google Analytics para Firebase:</strong> Para análisis de uso de la aplicación</p>
                                </div>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Facebook SDK:</strong> Para inicio de sesión con Facebook e Instagram</p>
                                </div>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Mercado Pago SDK:</strong> Para procesar pagos de forma segura</p>
                                </div>
                            </div>
                        </section>

                        <section id="actualizaciones" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">11. ACTUALIZACIONES DE ESTA POLÍTICA</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Podemos actualizar esta Política de Cookies periódicamente para reflejar cambios en las cookies que usamos o por otras razones operativas, legales o regulatorias.</p>
                                <p>Te notificaremos sobre cualquier cambio material publicando la nueva Política de Cookies en esta página y actualizando la fecha de &quot;Última actualización&quot; en la parte superior.</p>
                                <p>La fecha que figura en la parte superior de esta Política de Cookies indica cuándo fue actualizada por última vez.</p>
                            </div>
                        </section>

                        <section id="contacto" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">12. CONTACTO</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Si tenés alguna pregunta sobre nuestro uso de cookies o esta Política de Cookies, por favor contactanos:</p>
                                <div className="bg-accent text-accent-foreground p-6 rounded-lg border-2 border-primary">
                                    <p className="font-bold text-lg mb-3">Lanzate</p>
                                    <p><strong>Domicilio Legal:</strong></p>
                                    <p>Las Palmas 735</p>
                                    <p>Atlántida, Santa Clara del Mar</p>
                                    <p>Buenos Aires, CP 7609</p>
                                    <p>República Argentina</p>
                                    <p className="mt-4"><strong>Contacto:</strong></p>
                                    <p>Teléfono: <a href="tel:+5491135069709" className="text-blue-600 hover:text-blue-800 underline">+54 9 11 3506-9709</a></p>
                                    <p>Email: <a href="mailto:info@lanzate.app" className="text-blue-600 hover:text-blue-800 underline">info@lanzate.app</a></p>
                                    <p>Sitio Web: <a href="https://www.lanzate.app" className="text-blue-600 hover:text-blue-800 underline">https://www.lanzate.app</a></p>
                                </div>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-6">
                                    <p className="font-bold mb-2">Dirección Nacional de Protección de Datos Personales (DNPDP):</p>
                                    <p>Agencia de Acceso a la Información Pública</p>
                                    <p>Av. Pte. Gral. Julio A. Roca 710, Piso 3º</p>
                                    <p>C1067ABP - Ciudad Autónoma de Buenos Aires</p>
                                    <p>Tel: 0800-222-DATOS (3286)</p>
                                    <p>Web: <a href="https://www.argentina.gob.ar/aaip" className="text-blue-600 hover:text-blue-800 underline">www.argentina.gob.ar/aaip</a></p>
                                </div>
                                <p className="mt-6">Para más información sobre nuestras prácticas de privacidad, por favor revisá nuestra <Link href="/privacy-policy" className="text-blue-600 hover:text-blue-800 underline">Política de Privacidad</Link>.</p>
                            </div>
                        </section>
                    </div>
                </div>
            </div>
        </section>
    );
}

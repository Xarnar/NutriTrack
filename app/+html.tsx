import React, { type PropsWithChildren } from "react";
import { ScrollViewStyleReset, useServerDocumentContext } from "expo-router/html";

export default function RootHtml({ children }: PropsWithChildren) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();

  return (
    <html {...htmlAttributes} lang="es">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>NutriTrack — Bitácora personal de alimentación</title>
        <meta
          name="description"
          content="Seguimiento diario de comidas, agua, despensa, recetas y lista de compras."
        />
        <ScrollViewStyleReset />
        <style>{`
          html, body {
            background-color: #FAF7F2;
            color: #1F2421;
          }
          :focus-visible {
            outline: 2px solid #2D6A4F;
            outline-offset: 2px;
          }
          @media (prefers-color-scheme: dark) {
            html, body {
              background-color: #141916;
              color: #F3EFE8;
            }
            :focus-visible {
              outline-color: #52B788;
            }
          }
        `}</style>
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

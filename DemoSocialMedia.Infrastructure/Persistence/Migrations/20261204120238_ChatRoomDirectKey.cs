using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DemoSocialMedia.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ChatRoomDirectKey : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "DirectKey",
                table: "ChatRooms",
                type: "character varying(73)",
                maxLength: 73,
                nullable: true);

            // Mevcut birebir odalara anahtar ver. Eşzamanlılık hatası yüzünden aynı ikili için birden çok
            // oda oluşmuşsa yalnızca en eskisi anahtar alır (diğerleri unique index'i bozmasın diye null kalır).
            migrationBuilder.Sql("""
                UPDATE "ChatRooms" AS r
                SET "DirectKey" = k.key
                FROM (
                    SELECT DISTINCT ON (key) room_id, key
                    FROM (
                        SELECT m."ChatRoomId" AS room_id,
                               c."CreatedAt" AS created_at,
                               string_agg(m."UserId"::text, ':' ORDER BY m."UserId"::text COLLATE "C") AS key
                        FROM "ChatRoomMembers" m
                        JOIN "ChatRooms" c ON c."Id" = m."ChatRoomId"
                        WHERE NOT c."IsGroupChat"
                        GROUP BY m."ChatRoomId", c."CreatedAt"
                        HAVING count(*) = 2
                    ) pairs
                    ORDER BY key, created_at
                ) k
                WHERE r."Id" = k.room_id;
                """);

            migrationBuilder.CreateIndex(
                name: "IX_ChatRooms_DirectKey",
                table: "ChatRooms",
                column: "DirectKey",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_ChatRooms_DirectKey",
                table: "ChatRooms");

            migrationBuilder.DropColumn(
                name: "DirectKey",
                table: "ChatRooms");
        }
    }
}

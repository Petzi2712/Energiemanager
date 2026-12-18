using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Energy.Api.Migrations
{
    /// <inheritdoc />
    public partial class IntakeConfirmation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "IntakeKey",
                table: "Points",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "IntakeKey",
                table: "Nodes",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReleasedCheck",
                table: "Intakes",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateIndex(
                name: "IX_Points_IntakeKey",
                table: "Points",
                column: "IntakeKey",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Nodes_IntakeKey",
                table: "Nodes",
                column: "IntakeKey",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Points_IntakeKey",
                table: "Points");

            migrationBuilder.DropIndex(
                name: "IX_Nodes_IntakeKey",
                table: "Nodes");

            migrationBuilder.DropColumn(
                name: "IntakeKey",
                table: "Points");

            migrationBuilder.DropColumn(
                name: "IntakeKey",
                table: "Nodes");

            migrationBuilder.DropColumn(
                name: "ReleasedCheck",
                table: "Intakes");
        }
    }
}
